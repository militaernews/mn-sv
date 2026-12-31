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
</script>

<Pane id="ai-keys-title" title={m.aiProvidersTitle()} icon={IconKey}>
	<p class="mt-1 max-w-2xl text-[var(--muted)]">
		{m.aiProvidersText()}
		<a class="more" href="/docs/account#ai-provider-keys">
			{m.aiProviderDocs()}<IconArrow class="size-4" aria-hidden="true" />
		</a>
	</p>

	{#if failed}
		<div class="failed" role="alert">
			<p><IconWarning class="size-5" aria-hidden="true" />{m.aiProviderUnavailable()}</p>
			<button type="button" class={QUIET} onclick={load}>{m.errorRetry()}</button>
		</div>
	{:else}
		{#if linked.length}
			<ul>
				{#each linked as { provider, label, hint, model, lastUsedAt } (provider)}
					<li>
						{#if asking === provider}
							<p class="ask">{m.aiProviderRemoveAsk()}</p>
							<div class="acts">
								<button
									type="button"
									onclick={() => keep(provider)}
									{@attach (button) => button.focus()}
								>
									{m.aiProviderCancel()}
								</button>
								<button
									type="button"
									class="is-red"
									aria-label={m.aiProviderRemoveFor({ provider: label })}
									aria-busy={busy}
									onclick={() => remove(provider, label)}
								>
									{m.aiProviderRemove()}
								</button>
							</div>
						{:else}
							<div class="what">
								<strong>{label}</strong> <code>{hint}</code>
								<small>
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
							<div class="acts">
								<button
									type="button"
									aria-label={m.aiProviderReplaceFor({ provider: label })}
									onclick={(event) => add(provider, event.currentTarget)}
								>
									{m.aiProviderReplace()}
								</button>
								<button
									type="button"
									id="remove-{provider}"
									class="is-red"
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
			<p class={['none', !keys && 'is-loading']} aria-busy={!keys}>
				{keys ? m.aiProviderEmpty() : ''}
			</p>
		{/if}
		<p class="note" role="status">{note}</p>
		<div class="foot">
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
			<p>{m.aiProviderPrivacy()}</p>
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

<style>
	.more {
		display: inline-flex;
		align-items: center;
		gap: 0.3rem;
		min-height: 2.75rem;
		margin-block: -0.75rem;
		font-weight: 700;
		white-space: nowrap;
		color: var(--accent);
	}
	.more:hover {
		text-decoration: underline;
		text-underline-offset: 0.2em;
	}
	ul {
		display: grid;
		gap: 0.5rem;
		margin-top: 1rem;
	}
	li {
		--red: light-dark(
			color-mix(in oklab, var(--color-error) 82%, black),
			color-mix(in oklab, var(--color-error) 60%, white)
		);
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem 1rem;
		min-height: 4.5rem;
		border-radius: 0.9rem;
		background: var(--bg-2);
		padding: 0.7rem 0.75rem 0.7rem 1rem;
	}
	.what {
		flex: 1 1 14rem;
		min-width: 0;
	}
	strong {
		margin-right: 0.35rem;
		color: var(--strong);
	}
	code {
		font-size: 0.875rem;
		color: var(--ink);
	}
	small {
		display: flex;
		flex-wrap: wrap;
		column-gap: 0.9rem;
		font-size: 0.8125rem;
		overflow-wrap: anywhere;
		color: var(--muted);
	}
	.ask {
		flex: 1 1 14rem;
		font-weight: 700;
		color: var(--strong);
	}
	.acts {
		display: flex;
		gap: 0.4rem;
	}
	.acts button {
		min-height: 2.75rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--card);
		padding-inline: 1rem;
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--strong);
		transition: border-color 150ms ease;
	}
	.acts button:hover {
		border-color: var(--accent);
	}
	.acts .is-red {
		color: var(--red);
	}
	.acts .is-red:hover {
		border-color: var(--red);
	}
	.none {
		margin-top: 1rem;
		min-height: 1.5rem;
		font-weight: 700;
		color: var(--strong);
	}
	.is-loading {
		width: 12rem;
		border-radius: 0.5rem;
		background: var(--bg-2);
	}
	.note {
		margin-top: 0.75rem;
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--strong);
	}
	/* Still there for screen readers, so they hear the text when it comes. */
	.note:empty {
		margin: 0;
	}
	.foot {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.6rem 1rem;
		margin-top: 0.85rem;
	}
	.foot p {
		flex: 1 1 16rem;
		font-size: 0.875rem;
		color: var(--muted);
	}
	.failed {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		margin-top: 1rem;
	}
	.failed p {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		font-weight: 700;
		color: var(--strong);
	}
	.failed :global(svg) {
		flex: none;
		color: var(--color-error);
	}
</style>
