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

	let dialog = $state<HTMLDialogElement>();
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

	export function open(which?: AiProvider) {
		provider =
			which ??
			AI_PROVIDERS.find(({ id }) => !linked.some((row) => row.provider === id))?.id ??
			AI_PROVIDERS[0].id;
		key = problem = '';
		models = {};
		recognised = false;
		dialog?.showModal();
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
</script>

<dialog bind:this={dialog} aria-labelledby="ai-key-title" closedby={busy ? 'none' : 'any'}>
	<form onsubmit={save}>
		<h2 id="ai-key-title">{m.aiProviderAddTitle()}</h2>
		<p class="lead">{m.aiProviderAddText()}</p>

		<fieldset>
			<legend>{m.aiProviderProvider()}</legend>
			<div class="choices">
				{#each AI_PROVIDERS as { id, label } (id)}
					<label class="choice">
						<input
							type="radio"
							name="ai-provider"
							value={id}
							bind:group={provider}
							onchange={() => (recognised = false)}
						/>
						{label}
						{#if linked.some((row) => row.provider === id)}
							<IconCheck class="size-4" aria-hidden="true" />
						{/if}
					</label>
				{/each}
			</div>
		</fieldset>

		<div class="named">
			<label for="ai-key">{m.aiProviderKey()}</label>
			<a href={meta.keyUrl} target="_blank" rel="noreferrer noopener">
				{m.aiProviderGetKey()}
				<IconExternal class="size-3.5" aria-hidden="true" />
			</a>
		</div>
		<input
			id="ai-key"
			class="field is-code"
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
			aria-describedby="ai-key-hint{problem ? ' ai-key-problem' : ''}"
		/>
		<p id="ai-key-hint" class="hint" role="status">
			{recognised ? m.aiProviderRecognised({ provider: meta.label }) : ''}
			{replaces ? m.aiProviderAlreadyLinked() : ''}
		</p>

		<div class="named"><label for="ai-model">{m.aiProviderModel()}</label></div>
		<input
			id="ai-model"
			class="field is-code"
			bind:value={() => model, (text) => (models[provider] = text)}
			placeholder={meta.defaultModel}
			autocomplete="off"
			autocorrect="off"
			autocapitalize="none"
			spellcheck="false"
			enterkeyhint="done"
		/>

		{#if problem}<p id="ai-key-problem" class="problem" role="alert">{problem}</p>{/if}
		<div class="ends">
			<button type="button" class={QUIET} disabled={busy} onclick={() => dialog?.close()}>
				{m.aiProviderCancel()}
			</button>
			<button type="submit" class={PRIMARY} aria-busy={busy}>
				{#if busy}
					<IconLoader class="size-4.5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
				{/if}
				{busy ? m.aiProviderChecking() : m.aiProviderSave()}
			</button>
		</div>
	</form>
</dialog>

<style>
	dialog {
		width: min(32rem, calc(100vw - 2rem));
		max-height: calc(100dvh - 2rem);
		margin: auto;
		overscroll-behavior: contain;
		border: 1px solid var(--line);
		border-radius: 1.375rem;
		background: var(--card);
		padding: 1.4rem;
		color: var(--ink);
	}
	dialog::backdrop {
		overflow: hidden;
		overscroll-behavior: contain;
		background: rgb(2 10 24 / 0.6);
	}
	@media (prefers-reduced-motion: no-preference) {
		dialog[open] {
			animation: arrive 200ms ease;
		}
	}
	@keyframes arrive {
		from {
			opacity: 0;
			transform: translateY(8px);
		}
	}
	h2 {
		font-size: 1.2rem;
		font-weight: 800;
		color: var(--strong);
	}
	.lead {
		margin-top: 0.35rem;
		font-size: 0.9375rem;
		line-height: 1.5;
		color: var(--muted);
	}
	fieldset {
		margin-top: 1rem;
	}
	legend,
	.named label {
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--strong);
	}
	.choices {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr));
		gap: 0.5rem;
		margin-top: 0.4rem;
	}
	.choice {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		min-height: 2.75rem;
		border: 1px solid var(--line);
		border-radius: 0.8rem;
		padding-inline: 0.85rem;
		font-size: 0.9375rem;
		font-weight: 600;
		color: var(--ink);
		cursor: pointer;
		transition:
			border-color 150ms ease,
			background-color 150ms ease;
	}
	.choice:hover {
		border-color: var(--accent);
	}
	.choice:has(:checked) {
		border-color: var(--accent);
		background: var(--accent-soft);
		color: var(--strong);
	}
	.choice input {
		width: 1.1rem;
		height: 1.1rem;
		accent-color: var(--accent);
	}
	.choice :global(svg) {
		margin-left: auto;
		color: var(--accent);
	}
	.named {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		min-height: 2.75rem;
		margin-top: 0.4rem;
	}
	.named a {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
		min-height: 2.75rem;
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--accent);
	}
	.named a:hover {
		text-decoration: underline;
		text-underline-offset: 0.2em;
	}
	.field {
		width: 100%;
		min-height: 2.875rem;
		border: 1px solid var(--line);
		border-radius: 0.8rem;
		background: var(--bg);
		padding-inline: 0.9rem;
		font-size: 1rem;
		color: var(--ink);
	}
	.field:focus-visible {
		border-color: var(--accent);
		outline: 2px solid var(--ring);
	}
	.is-code {
		font-family: var(--font-mono, monospace);
	}
	.hint {
		margin-top: 0.35rem;
		min-height: 1.25rem;
		font-size: 0.875rem;
		line-height: 1.4;
		color: var(--muted);
	}
	.problem {
		margin-top: 0.75rem;
		font-size: 0.9375rem;
		font-weight: 700;
		color: light-dark(
			color-mix(in oklab, var(--color-error) 82%, black),
			color-mix(in oklab, var(--color-error) 60%, white)
		);
	}
	.ends {
		display: flex;
		flex-wrap: wrap;
		justify-content: flex-end;
		gap: 0.6rem;
		margin-top: 1.1rem;
	}
	@media (width < 28rem) {
		.ends > :global(button) {
			flex: 1 1 auto;
		}
	}
</style>
