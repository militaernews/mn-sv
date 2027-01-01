<script lang="ts">
	/** The account's own keys for AI providers. A key is sent once, encrypted on the server and
	 *  never read back: this list only knows a masked hint. One key is enough for Geo, more give
	 *  it a choice of models. */
	import { onMount, tick } from 'svelte';
	import IconArrow from '~icons/lucide/arrow-right';
	import IconKey from '~icons/lucide/key-round';
	import IconPlus from '~icons/lucide/plus';
	import IconWarning from '~icons/lucide/triangle-alert';
	import { AI_PROVIDERS, type AiKeySummary, type AiProvider } from '#lib/ai/providers.js';
	import { ago } from '#lib/convert/time.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import { toasts } from '#lib/toast.svelte.js';
	import AiKeyDialog from './AiKeyDialog.svelte';
	import { QUIET } from './buttons.js';
	import Pane from './Pane.svelte';

	let {
		count = $bindable(null)
	}: { /** How many are linked; `null` until that is known. */ count?: number | null } = $props();

	let keys = $state.raw<AiKeySummary[] | null>(null);
	let failed = $state(false);
	/** The key that waits for "really remove?". */
	let asking = $state<AiProvider | null>(null);
	let busy = $state(false);
	let note = $state('');
	let dialog = $state<AiKeyDialog>();
	let adder = $state<HTMLButtonElement>();

	const linked = $derived(
		AI_PROVIDERS.flatMap(({ id, label }) => {
			const key = keys?.find((row) => row.provider === id);
			return key ? [{ ...key, label }] : [];
		})
	);

	/** Opens the form, for a provider that has a key already or for a new one. */
	export function add(provider?: AiProvider, from?: HTMLElement | null) {
		note = '';
		asking = null;
		dialog?.open(provider, from ?? adder);
	}

	function take(list: AiKeySummary[] | undefined) {
		keys = list ?? [];
		count = keys.length;
	}

	async function load() {
		failed = false;
		const response = await fetch('/api/ai/keys').catch(() => null);
		const answer = response?.ok ? await response.json().catch(() => null) : null;
		if (answer) take(answer.keys);
		else failed = true;
	}
	onMount(load);

	async function remove(provider: AiProvider, label: string) {
		if (busy) return;
		busy = true;
		note = '';
		const response = await fetch(`/api/ai/keys?provider=${provider}`, { method: 'DELETE' }).catch(
			() => null
		);
		busy = false;
		asking = null;
		if (!response?.ok) {
			note = m.aiProviderUnavailable();
			return;
		}
		take((await response.json()).keys);
		toasts.show(m.aiProviderGone({ provider: label }));
		adder?.focus();
	}

	async function keep(provider: AiProvider) {
		asking = null;
		await tick();
		document.getElementById(`remove-${provider}`)?.focus();
	}

	const action =
		'btn h-auto min-h-11 rounded-full border border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card ';
	const red = 'text-[color:var(--red)] hover:border-[color:var(--red)]';
</script>

<Pane id="ai-keys-title" title={m.aiProvidersTitle()} icon={IconKey}>
	<p class="mt-1 max-w-2xl text-muted">
		{m.aiProvidersText()}
		<a
			class="-my-3 inline-flex min-h-11 items-center gap-[0.3rem] font-bold whitespace-nowrap text-accent hover:underline hover:underline-offset-[0.2em]"
			href="/docs/account#ai-provider-keys"
		>
			{m.aiProviderDocs()}<IconArrow class="size-4" aria-hidden="true" />
		</a>
	</p>

	{#if failed}
		<div class="mt-4 flex flex-wrap items-center justify-between gap-3" role="alert">
			<p class="flex items-center gap-[0.6rem] font-bold text-strong">
				<IconWarning
					class="size-5 shrink-0 text-[color:var(--color-error)]"
					aria-hidden="true"
				/>{m.aiProviderUnavailable()}
			</p>
			<button type="button" class={QUIET} onclick={load}>{m.errorRetry()}</button>
		</div>
	{:else}
		{#if linked.length}
			<ul class="mt-4 grid gap-2">
				{#each linked as { provider, label, hint, model, lastUsedAt } (provider)}
					<li
						class="flex min-h-[4.5rem] flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-[0.9rem] bg-page-2 py-[0.7rem] pr-3 pl-4 [--red:light-dark(color-mix(in_oklab,var(--color-error)_82%,black),color-mix(in_oklab,var(--color-error)_60%,white))]"
					>
						{#if asking === provider}
							<p class="flex-[1_1_14rem] font-bold text-strong">{m.aiProviderRemoveAsk()}</p>
							<div class="flex gap-[0.4rem]">
								<button
									type="button"
									class={action}
									onclick={() => keep(provider)}
									{@attach (button) => button.focus()}
								>
									{m.aiProviderCancel()}
								</button>
								<button
									type="button"
									class={[action, red]}
									aria-label={m.aiProviderRemoveFor({ provider: label })}
									aria-busy={busy}
									onclick={() => remove(provider, label)}
								>
									{m.aiProviderRemove()}
								</button>
							</div>
						{:else}
							<div class="min-w-0 flex-[1_1_14rem]">
								<strong class="mr-[0.35rem] text-strong">{label}</strong>
								<code class="text-sm text-ink">{hint}</code>
								<small
									class="flex flex-wrap gap-x-[0.9rem] text-[0.8125rem] [overflow-wrap:anywhere] text-muted"
								>
									{#if model}<span>{model}</span>{/if}
									<span>
										{lastUsedAt
											? m.aiProviderUsed({
													when: ago(lastUsedAt, Date.now(), localeState.value)
												})
											: m.aiProviderUnused()}
									</span>
								</small>
							</div>
							<div class="flex gap-[0.4rem]">
								<button
									type="button"
									class={action}
									aria-label={m.aiProviderReplaceFor({ provider: label })}
									onclick={(event) => add(provider, event.currentTarget)}
								>
									{m.aiProviderReplace()}
								</button>
								<button
									type="button"
									id="remove-{provider}"
									class={[action, red]}
									aria-label={m.aiProviderRemoveFor({ provider: label })}
									onclick={() => (asking = provider)}
								>
									{m.aiProviderRemove()}
								</button>
							</div>
						{/if}
					</li>
				{/each}
			</ul>
		{:else}
			<!-- The same height before and after the list has arrived. -->
			<p
				class={['mt-4 min-h-6 font-bold text-strong', !keys && 'w-48 rounded-lg bg-page-2']}
				aria-busy={!keys}
			>
				{keys ? m.aiProviderEmpty() : ''}
			</p>
		{/if}
		<p class="mt-3 text-sm font-bold text-strong empty:m-0" role="status">{note}</p>
		<div class="mt-[0.85rem] flex flex-wrap items-center gap-x-4 gap-y-[0.6rem]">
			<button
				type="button"
				class={QUIET}
				disabled={!keys}
				bind:this={adder}
				onclick={(event) => add(undefined, event.currentTarget)}
			>
				<IconPlus class="size-4.5" aria-hidden="true" />
				{m.aiProviderAdd()}
			</button>
			<p class="flex-[1_1_16rem] text-sm text-muted">{m.aiProviderPrivacy()}</p>
		</div>
	{/if}
</Pane>

<AiKeyDialog
	bind:this={dialog}
	linked={linked.map(({ provider, model }) => ({ provider, model }))}
	onsaved={(list, said) => {
		take(list);
		note = said;
	}}
/>
