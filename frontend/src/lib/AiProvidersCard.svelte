<script lang="ts">
	/** Link AI provider keys to the account (BYOK).
	 *
	 * The key is sent once, encrypted on the server, and never read back: the
	 * card only ever shows a masked hint. Every provider is independent - one
	 * key is enough for the geolocation tool, more give it a choice of models.
	 */
	import { onMount } from 'svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { AI_PROVIDERS, type AiProvider } from '#lib/ai/providers.js';
	import IconKeyRound from '~icons/lucide/key-round';
	import IconPlus from '~icons/lucide/plus';
	import IconInfo from '~icons/lucide/info';
	import IconCheck from '~icons/lucide/check';
	import IconExternalLink from '~icons/lucide/external-link';
	import IconTriangleAlert from '~icons/lucide/triangle-alert';

	interface SavedKey {
		provider: AiProvider;
		hint: string;
		model: string;
		updatedAt: number;
		lastUsedAt: number | null;
	}

	let saved = $state<SavedKey[]>([]);
	let loading = $state(true);
	let unavailable = $state(false);
	let drafts = $state<Record<string, string>>({});
	let models = $state<Record<string, string>>({});
	let busy = $state<string | null>(null);
	let notices = $state<Record<string, string>>({});

	/** The add/replace popup: one provider at a time instead of every form at once. */
	let dialog = $state<HTMLDialogElement | null>(null);
	let keyInput = $state<HTMLInputElement | null>(null);
	let active = $state<AiProvider>('openrouter');
	let dialogNotice = $state('');
	let dialogBusy = $state(false);

	const byProvider = $derived(new Map(saved.map((row) => [row.provider, row])));
	/** Linked providers only, in the canonical order. */
	const linked = $derived(
		AI_PROVIDERS.flatMap((provider) => {
			const key = byProvider.get(provider.id);
			return key ? [{ provider, key }] : [];
		})
	);
	const activeMeta = $derived(
		AI_PROVIDERS.find((provider) => provider.id === active) ?? AI_PROVIDERS[0]
	);
	const activeSaved = $derived(byProvider.get(active));

	function applyKeys(keys: SavedKey[] | undefined) {
		saved = Array.isArray(keys) ? keys : [];
		for (const row of saved) {
			if (row.model) models[row.provider] = row.model;
		}
	}

	async function reload() {
		loading = true;
		unavailable = false;
		try {
			const response = await fetch('/api/ai/keys');
			if (response.status === 401) return;
			const result = await response.json().catch(() => ({}));
			if (!response.ok) {
				unavailable = true;
				return;
			}
			applyKeys(result.keys);
		} catch {
			unavailable = true;
		} finally {
			loading = false;
		}
	}

	onMount(() => {
		for (const provider of AI_PROVIDERS) models[provider.id] = provider.defaultModel;
		void reload();
	});

	function openDialog(provider?: AiProvider) {
		active =
			provider ?? AI_PROVIDERS.find((row) => !byProvider.has(row.id))?.id ?? AI_PROVIDERS[0].id;
		dialogNotice = '';
		const meta = AI_PROVIDERS.find((row) => row.id === active);
		if (!models[active]) models[active] = byProvider.get(active)?.model ?? meta?.defaultModel ?? '';
		dialog?.showModal();
		keyInput?.focus();
	}

	function onProviderChange() {
		dialogNotice = '';
		const meta = AI_PROVIDERS.find((row) => row.id === active);
		if (!models[active]) models[active] = byProvider.get(active)?.model ?? meta?.defaultModel ?? '';
	}

	async function save() {
		const provider = active;
		const key = (drafts[provider] ?? '').trim();
		dialogNotice = '';
		if (key.length < 10) {
			dialogNotice = m.aiProviderInvalid();
			return;
		}
		dialogBusy = true;
		try {
			const response = await fetch('/api/ai/keys', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ provider, key, model: models[provider] ?? '' })
			});
			const result = await response.json().catch(() => ({}));
			if (!response.ok) {
				dialogNotice =
					result.error === 'invalid-key' ? m.aiProviderInvalid() : m.aiProviderUnavailable();
				return;
			}
			drafts[provider] = '';
			applyKeys(result.keys);
			notices[provider] = result.verified
				? m.aiProviderSaved()
				: result.status
					? m.aiProviderSavedUnverified({ status: String(result.status) })
					: m.aiProviderSavedOffline();
			dialog?.close();
		} catch {
			dialogNotice = m.aiProviderUnavailable();
		} finally {
			dialogBusy = false;
		}
	}

	async function remove(provider: AiProvider) {
		busy = provider;
		notices[provider] = '';
		try {
			const response = await fetch(`/api/ai/keys?provider=${provider}`, { method: 'DELETE' });
			const result = await response.json().catch(() => ({}));
			if (!response.ok) {
				notices[provider] = m.aiProviderUnavailable();
				return;
			}
			applyKeys(result.keys);
			models[provider] = AI_PROVIDERS.find((row) => row.id === provider)?.defaultModel ?? '';
		} catch {
			notices[provider] = m.aiProviderUnavailable();
		} finally {
			busy = null;
		}
	}
</script>

<section class="ai-card" aria-labelledby="ai-providers-title">
	<div class="ai-head">
		<span class="ai-icon" aria-hidden="true"><IconKeyRound class="size-5" /></span>
		<div class="min-w-0">
			<h2 id="ai-providers-title" class="ai-title">{m.aiProvidersTitle()}</h2>
			<p class="ai-text">{m.aiProvidersText()}</p>
			<a class="ai-docs" href="/docs/account#ai-provider-keys">
				<IconInfo class="size-3" aria-hidden="true" />
				{m.aiProviderDocs()}
			</a>
		</div>
	</div>

	{#if loading}
		<div class="ai-loading" role="status" aria-live="polite">
			<span class="ai-spinner" aria-hidden="true"></span>
		</div>
	{:else if unavailable}
		<p class="ai-error" role="alert">
			<IconTriangleAlert class="size-4 shrink-0" aria-hidden="true" />
			{m.aiProviderUnavailable()}
		</p>
	{:else}
		{#if linked.length}
			<ul class="ai-linked">
				{#each linked as { provider, key } (provider.id)}
					<li class="ai-linked-row" data-provider={provider.id}>
						<div class="ai-linked-main">
							<span class="ai-name">{provider.label}</span>
							<span class="ai-badge is-on">
								<IconCheck class="size-3" aria-hidden="true" />
								{key.hint}
							</span>
							{#if key.model}
								<span class="ai-model">{key.model}</span>
							{/if}
						</div>
						<div class="ai-row-actions">
							<button
								type="button"
								class="ai-replace"
								aria-label={m.aiProviderReplaceFor({ provider: provider.label })}
								onclick={() => openDialog(provider.id)}
							>
								{m.aiProviderReplace()}
							</button>
							<button
								type="button"
								class="ai-remove"
								disabled={busy === provider.id}
								aria-label={m.aiProviderRemoveFor({ provider: provider.label })}
								onclick={() => remove(provider.id)}
							>
								{m.aiProviderRemove()}
							</button>
						</div>
						{#if notices[provider.id]}
							<p class="ai-notice" role="status">{notices[provider.id]}</p>
						{/if}
					</li>
				{/each}
			</ul>
		{:else}
			<p class="ai-empty">{m.aiProviderEmpty()}</p>
		{/if}
		<button type="button" class="ai-add" onclick={() => openDialog()}>
			<IconPlus class="size-4" aria-hidden="true" />
			{m.aiProviderAdd()}
		</button>
		<p class="ai-privacy">{m.aiProviderPrivacy()}</p>
	{/if}
</section>

<dialog
	bind:this={dialog}
	class="ai-dialog"
	aria-labelledby="ai-dialog-title"
	onclick={(event) => {
		if (event.target === dialog) dialog?.close();
	}}
>
	<h3 id="ai-dialog-title" class="ai-dialog-title">{m.aiProviderAddTitle()}</h3>
	<p class="ai-dialog-text">{m.aiProviderAddText()}</p>
	<div class="ai-dialog-fields">
		<label class="ai-field">
			<span class="ai-label">{m.aiProviderProvider()}</span>
			<select class="ai-input ai-select" bind:value={active} onchange={onProviderChange}>
				{#each AI_PROVIDERS as provider (provider.id)}
					<option value={provider.id}>{provider.label}</option>
				{/each}
			</select>
		</label>
		<label class="ai-field">
			<span class="ai-label">{m.aiProviderModel()}</span>
			<input
				class="ai-input"
				bind:value={models[active]}
				placeholder={activeMeta.defaultModel}
				autocomplete="off"
				spellcheck="false"
			/>
		</label>
		<label class="ai-field">
			<span class="ai-label">{m.aiProviderKey()}</span>
			<input
				bind:this={keyInput}
				class="ai-input ai-key"
				type="password"
				bind:value={drafts[active]}
				placeholder={activeSaved ? m.aiProviderKeyReplace() : activeMeta.keyPlaceholder}
				autocomplete="new-password"
				spellcheck="false"
			/>
		</label>
	</div>
	{#if activeSaved}
		<p class="ai-hint">
			<IconCheck class="size-3 shrink-0" aria-hidden="true" />
			{m.aiProviderAlreadyLinked()}
		</p>
	{/if}
	{#if dialogNotice}
		<p class="ai-notice is-error" role="alert">{dialogNotice}</p>
	{/if}
	<div class="ai-dialog-actions">
		<a class="ai-docs" href={activeMeta.keyUrl} target="_blank" rel="noreferrer noopener">
			{m.aiProviderGetKey()}
			<IconExternalLink class="size-3" aria-hidden="true" />
		</a>
		<div class="ai-dialog-buttons">
			<button type="button" class="ai-cancel" onclick={() => dialog?.close()}>
				{m.aiProviderCancel()}
			</button>
			<button type="button" class="ai-save" disabled={dialogBusy} onclick={save}>
				{dialogBusy ? '…' : m.aiProviderSave()}
			</button>
		</div>
	</div>
</dialog>

<style>
	.ai-card {
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--card);
		padding: 1.15rem;
		box-shadow: 0 1px 2px rgb(0 0 0 / 0.04);
	}
	@media (min-width: 40rem) {
		.ai-card {
			padding: 1.35rem;
		}
	}
	.ai-head {
		display: flex;
		align-items: flex-start;
		gap: 0.65rem;
	}
	.ai-icon {
		display: grid;
		width: 2.25rem;
		height: 2.25rem;
		flex-shrink: 0;
		place-items: center;
		border-radius: 0.7rem;
		background: var(--accent-soft);
		color: var(--accent);
	}
	.ai-title {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		font-size: 1.05rem;
		font-weight: 800;
		color: var(--strong);
	}
	.ai-text {
		margin-top: 0.15rem;
		font-size: 0.85rem;
		color: var(--muted);
	}
	.ai-docs {
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
		font-size: 0.75rem;
		font-weight: 700;
		color: var(--accent);
	}
	.ai-docs:hover {
		text-decoration: underline;
		text-underline-offset: 0.2em;
	}
	.ai-head .ai-docs {
		margin-top: 0.35rem;
	}
	.ai-loading {
		display: grid;
		min-height: 4rem;
		place-items: center;
	}
	.ai-spinner {
		width: 1.25rem;
		height: 1.25rem;
		border-radius: 999px;
		border: 2px solid var(--line);
		border-top-color: var(--accent);
		animation: ai-spin 800ms linear infinite;
	}
	@keyframes ai-spin {
		to {
			transform: rotate(360deg);
		}
	}
	.ai-error {
		margin-top: 0.9rem;
		display: flex;
		align-items: center;
		gap: 0.4rem;
		border: 1px solid color-mix(in srgb, var(--error, #dc2626) 40%, var(--line));
		border-radius: 0.75rem;
		background: color-mix(in srgb, var(--error, #dc2626) 8%, transparent);
		padding: 0.6rem 0.75rem;
		font-size: 0.8rem;
		font-weight: 600;
		color: var(--error, #dc2626);
	}
	.ai-linked {
		margin-top: 1rem;
		display: grid;
		gap: 0.5rem;
	}
	.ai-linked-row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.45rem;
		border: 1px solid var(--line);
		border-radius: 0.85rem;
		background: var(--bg-2);
		padding: 0.6rem 0.75rem;
	}
	.ai-linked-main {
		display: flex;
		min-width: 0;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.45rem;
	}
	.ai-name {
		font-size: 0.9rem;
		font-weight: 800;
		color: var(--strong);
	}
	.ai-badge {
		display: inline-flex;
		align-items: center;
		gap: 0.2rem;
		border-radius: 999px;
		border: 1px solid var(--line);
		background: var(--card);
		padding: 0.05rem 0.5rem;
		font-size: 0.65rem;
		font-weight: 700;
		color: var(--muted);
	}
	.ai-badge.is-on {
		border-color: color-mix(in srgb, var(--accent) 45%, var(--line));
		background: var(--accent-soft);
		color: var(--accent);
	}
	.ai-model {
		font-family: var(--font-mono, monospace);
		font-size: 0.7rem;
		color: var(--muted);
		overflow-wrap: anywhere;
	}
	.ai-row-actions {
		margin-left: auto;
		display: flex;
		gap: 0.4rem;
	}
	.ai-empty {
		margin-top: 1rem;
		font-size: 0.8rem;
		color: var(--muted);
	}
	.ai-add {
		margin-top: 0.75rem;
		display: inline-flex;
		min-height: 2.35rem;
		align-items: center;
		gap: 0.35rem;
		border-radius: 999px;
		border: 1px dashed var(--line);
		padding: 0 0.9rem;
		font-size: 0.8rem;
		font-weight: 800;
		color: var(--accent);
	}
	.ai-add:hover {
		border-color: var(--accent);
		background: var(--accent-soft);
	}
	.ai-notice {
		flex-basis: 100%;
		font-size: 0.78rem;
		font-weight: 600;
		color: var(--accent);
	}
	.ai-notice.is-error {
		margin-top: 0.5rem;
		color: var(--error, #dc2626);
	}
	.ai-privacy {
		margin-top: 0.9rem;
		border-top: 1px solid var(--line);
		padding-top: 0.75rem;
		font-size: 0.75rem;
		color: var(--muted);
	}

	/* The popup: a small native dialog, centered over a dimmed page. */
	.ai-dialog {
		margin: auto;
		width: min(30rem, 92vw);
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--card);
		padding: 1.25rem;
		color: var(--ink);
	}
	.ai-dialog::backdrop {
		background: rgb(0 0 0 / 0.5);
	}
	.ai-dialog-title {
		font-size: 1.05rem;
		font-weight: 800;
		color: var(--strong);
	}
	.ai-dialog-text {
		margin-top: 0.25rem;
		font-size: 0.8rem;
		color: var(--muted);
	}
	.ai-dialog-fields {
		margin-top: 0.9rem;
		display: grid;
		gap: 0.6rem;
	}
	.ai-field {
		display: grid;
		min-width: 0;
		gap: 0.2rem;
	}
	.ai-label {
		font-size: 0.65rem;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--muted);
	}
	.ai-input {
		min-width: 0;
		min-height: 2.35rem;
		width: 100%;
		border-radius: 0.6rem;
		border: 1px solid var(--line);
		background: var(--bg);
		padding: 0 0.6rem;
		font-size: 0.8rem;
		color: var(--ink);
	}
	.ai-select {
		appearance: auto;
	}
	.ai-key {
		font-family: var(--font-mono, monospace);
	}
	.ai-input:focus {
		border-color: var(--accent);
		outline: none;
	}
	.ai-hint {
		margin-top: 0.5rem;
		display: flex;
		align-items: center;
		gap: 0.3rem;
		font-size: 0.75rem;
		color: var(--muted);
	}
	.ai-dialog-actions {
		margin-top: 1rem;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.6rem;
	}
	.ai-dialog-buttons {
		margin-left: auto;
		display: flex;
		gap: 0.4rem;
	}
	.ai-save {
		min-height: 2.35rem;
		border-radius: 999px;
		background: var(--accent);
		padding: 0 1rem;
		font-size: 0.8rem;
		font-weight: 800;
		color: var(--accent-ink);
	}
	.ai-save:disabled,
	.ai-remove:disabled {
		opacity: 0.5;
	}
	.ai-remove,
	.ai-replace,
	.ai-cancel {
		min-height: 2.35rem;
		border-radius: 999px;
		border: 1px solid var(--line);
		background: transparent;
		padding: 0 0.8rem;
		font-size: 0.8rem;
		font-weight: 700;
		color: var(--muted);
	}
	.ai-replace:hover {
		border-color: var(--accent);
		color: var(--accent);
	}
	.ai-remove:hover {
		border-color: var(--error, #dc2626);
		color: var(--error, #dc2626);
	}
	.ai-cancel:hover {
		border-color: var(--accent);
		color: var(--accent);
	}
	@media (prefers-reduced-motion: reduce) {
		.ai-spinner {
			animation: none;
		}
	}
</style>
