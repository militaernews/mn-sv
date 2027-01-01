<script lang="ts">
	/** Adding or replacing one key. Pasting a key picks its provider. */
	import IconCheck from '~icons/lucide/check';
	import IconExternal from '~icons/lucide/external-link';
	import IconLoader from '~icons/lucide/loader-circle';
	import {
		AI_PROVIDERS,
		providerOfKey,
		type AiKeySummary,
		type AiProvider
	} from '#lib/ai/providers.js';
	import Dialog from '#lib/Dialog.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { PRIMARY, QUIET } from './buttons.js';

	let {
		linked,
		onsaved
	}: {
		/** Providers that have a key, with the model it is used for. */
		linked: { provider: AiProvider; model: string }[];
		/** The new list and what the check said. */
		onsaved: (keys: AiKeySummary[], note: string) => void;
	} = $props();

	const own = $props.id();
	const keyId = `${own}-key`;
	const hintId = `${own}-key-hint`;
	const problemId = `${own}-key-problem`;
	const modelId = `${own}-model`;
	const providerName = `${own}-provider`;

	let dialog = $state<Dialog>();
	let field = $state<HTMLInputElement>();
	let provider = $state<AiProvider>('openrouter');
	let key = $state('');
	/** Models that were typed; the others keep their standard. */
	let models = $state<Partial<Record<AiProvider, string>>>({});
	/** The pasted key belongs to the provider that is chosen now. */
	let recognised = $state(false);
	let busy = $state(false);
	let problem = $state('');

	const meta = $derived(AI_PROVIDERS.find(({ id }) => id === provider)!);
	const replaces = $derived(linked.some((row) => row.provider === provider));
	const model = $derived(
		models[provider] ??
			(linked.find((row) => row.provider === provider)?.model || meta.defaultModel)
	);

	export function open(which?: AiProvider, from?: HTMLElement | null) {
		provider =
			which ??
			AI_PROVIDERS.find(({ id }) => !linked.some((row) => row.provider === id))?.id ??
			AI_PROVIDERS[0].id;
		key = problem = '';
		models = {};
		recognised = false;
		dialog?.open(from);
		field?.focus();
	}

	function typed() {
		problem = '';
		const owner = providerOfKey(key);
		if (owner) provider = owner;
		recognised = Boolean(owner);
	}

	function refuse(why: string) {
		problem = why;
		field?.focus();
	}

	async function save(event: SubmitEvent) {
		event.preventDefault();
		if (busy) return;
		const sent = key.trim();
		// The same rule as the server's, so a slip costs no request.
		if (sent.length < 10 || /\s/.test(sent)) return refuse(m.aiProviderInvalid());
		busy = true;
		problem = '';
		const response = await fetch('/api/ai/keys', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ provider, key: sent, model })
		}).catch(() => null);
		const answer = await response?.json().catch(() => null);
		busy = false;
		if (!response?.ok || !answer) {
			return refuse(
				answer?.error === 'invalid-key' ? m.aiProviderInvalid() : m.aiProviderUnavailable()
			);
		}
		const said = answer.verified
			? m.aiProviderSaved()
			: answer.status
				? m.aiProviderSavedUnverified({ status: answer.status })
				: m.aiProviderSavedOffline();
		onsaved(answer.keys, `${meta.label}: ${said}`);
		key = '';
		dialog?.close();
	}

	const fieldClass =
		'input h-auto min-h-[2.875rem] w-full rounded-[0.8rem] border-line bg-page px-[0.9rem] text-base text-ink [font-family:var(--font-mono,monospace)] focus-visible:border-accent focus-visible:outline-2 focus-visible:outline-[var(--ring)]';
</script>

<Dialog bind:this={dialog} onsubmit={save} {busy}>
	{#snippet title()}{m.aiProviderAddTitle()}{/snippet}

	<p class="mt-[0.35rem] text-[0.9375rem] leading-normal text-muted">{m.aiProviderAddText()}</p>

	<fieldset class="mt-4">
		<legend class="text-sm font-bold text-strong">{m.aiProviderProvider()}</legend>
		<div class="mt-[0.4rem] grid grid-cols-[repeat(auto-fit,minmax(10rem,1fr))] gap-2">
			{#each AI_PROVIDERS as { id, label } (id)}
				<label
					class="flex min-h-11 cursor-pointer items-center gap-[0.6rem] rounded-[0.8rem] border border-line px-[0.85rem] text-[0.9375rem] font-semibold text-ink transition-colors hover:border-accent has-[:checked]:border-accent has-[:checked]:bg-accent-soft has-[:checked]:text-strong"
				>
					<input
						type="radio"
						class="size-[1.1rem] accent-accent"
						name={providerName}
						value={id}
						bind:group={provider}
						onchange={() => (recognised = false)}
					/>
					{label}
					{#if linked.some((row) => row.provider === id)}
						<IconCheck class="ml-auto size-4 text-accent" aria-hidden="true" />
					{/if}
				</label>
			{/each}
		</div>
	</fieldset>

	<div class="mt-[0.4rem] flex min-h-11 items-center justify-between gap-4">
		<label for={keyId} class="text-sm font-bold text-strong">{m.aiProviderKey()}</label>
		<a
			href={meta.keyUrl}
			target="_blank"
			rel="noreferrer noopener"
			class="inline-flex min-h-11 items-center gap-[0.35rem] text-sm font-bold text-accent hover:underline hover:underline-offset-[0.2em]"
		>
			{m.aiProviderGetKey()}
			<IconExternal class="size-3.5" aria-hidden="true" />
		</a>
	</div>
	<input
		id={keyId}
		class={fieldClass}
		type="password"
		bind:this={field}
		bind:value={key}
		oninput={typed}
		placeholder={meta.keyPlaceholder}
		autocomplete="new-password"
		autocapitalize="none"
		spellcheck="false"
		enterkeyhint="done"
		aria-invalid={problem ? 'true' : undefined}
		aria-describedby={problem ? `${hintId} ${problemId}` : hintId}
	/>
	<p id={hintId} class="mt-[0.35rem] min-h-5 text-sm leading-[1.4] text-muted" role="status">
		{recognised ? m.aiProviderRecognised({ provider: meta.label }) : ''}
		{replaces ? m.aiProviderAlreadyLinked() : ''}
	</p>

	<div class="mt-[0.4rem] flex min-h-11 items-center justify-between gap-4">
		<label for={modelId} class="text-sm font-bold text-strong">{m.aiProviderModel()}</label>
	</div>
	<input
		id={modelId}
		class={fieldClass}
		bind:value={() => model, (text) => (models[provider] = text)}
		placeholder={meta.defaultModel}
		autocomplete="off"
		autocorrect="off"
		autocapitalize="none"
		spellcheck="false"
		enterkeyhint="done"
	/>

	{#if problem}<p
			id={problemId}
			class="mt-3 text-[0.9375rem] font-bold text-[color:light-dark(color-mix(in_oklab,var(--color-error)_82%,black),color-mix(in_oklab,var(--color-error)_60%,white))]"
			role="alert"
		>
			{problem}
		</p>{/if}

	{#snippet actions()}
		<button type="button" class={QUIET} disabled={busy} onclick={() => dialog?.close()}>
			{m.aiProviderCancel()}
		</button>
		<button type="submit" class={PRIMARY} aria-busy={busy}>
			{#if busy}
				<IconLoader class="size-4.5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
			{/if}
			{busy ? m.aiProviderChecking() : m.aiProviderSave()}
		</button>
	{/snippet}
</Dialog>
