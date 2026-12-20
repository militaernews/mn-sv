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

	const byProvider = $derived(new Map(saved.map((row) => [row.provider, row])));
	/** One row per provider, linked or not. */
	const rows = $derived(
		AI_PROVIDERS.map((provider) => ({ provider, linked: byProvider.get(provider.id) }))
	);

	function applyKeys(keys: SavedKey[] | undefined) {
		saved = Array.isArray(keys) ? keys : [];
		for (const row of saved) {
			if (!models[row.provider]) models[row.provider] = row.model;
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

	async function save(provider: AiProvider) {
		const key = (drafts[provider] ?? '').trim();
		notices[provider] = '';
		if (key.length < 10) {
			notices[provider] = m.aiProviderInvalid();
			return;
		}
		busy = provider;
		try {
			const response = await fetch('/api/ai/keys', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ provider, key, model: models[provider] ?? '' })
			});
			const result = await response.json().catch(() => ({}));
			if (!response.ok) {
				notices[provider] =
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
		} catch {
			notices[provider] = m.aiProviderUnavailable();
		} finally {
			busy = null;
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
		<ul class="ai-list">
			{#each rows as { provider, linked } (provider.id)}
				<li class="ai-row" data-provider={provider.id}>
					<div class="ai-row-head">
						<span class="ai-name">{provider.label}</span>
						{#if linked}
							<span class="ai-badge is-on">
								<IconCheck class="size-3" aria-hidden="true" />
								{m.aiProviderLinked({ hint: linked.hint })}
							</span>
						{:else}
							<span class="ai-badge">{m.aiProviderNotLinked()}</span>
						{/if}
						<a class="ai-get" href={provider.keyUrl} target="_blank" rel="noreferrer noopener">
							{m.aiProviderGetKey()}
							<IconExternalLink class="size-3" aria-hidden="true" />
						</a>
					</div>
					<div class="ai-fields">
						<label class="ai-field">
							<span class="ai-label">{m.aiProviderModel()}</span>
							<input
								class="ai-input"
								bind:value={models[provider.id]}
								placeholder={provider.defaultModel}
								autocomplete="off"
								spellcheck="false"
							/>
						</label>
						<label class="ai-field">
							<span class="ai-label">{m.aiProviderKey()}</span>
							<input
								class="ai-input ai-key"
								type="password"
								bind:value={drafts[provider.id]}
								placeholder={linked ? m.aiProviderKeyReplace() : provider.keyPlaceholder}
								autocomplete="new-password"
								spellcheck="false"
							/>
						</label>
						<div class="ai-actions">
							<button
								type="button"
								class="ai-save"
								disabled={busy === provider.id}
								onclick={() => save(provider.id)}
							>
								{busy === provider.id ? '…' : m.aiProviderSave()}
							</button>
							{#if linked}
								<button
									type="button"
									class="ai-remove"
									disabled={busy === provider.id}
									onclick={() => remove(provider.id)}
								>
									{m.aiProviderRemove()}
								</button>
							{/if}
						</div>
					</div>
					{#if notices[provider.id]}
						<p class="ai-notice" role="status">{notices[provider.id]}</p>
					{/if}
				</li>
			{/each}
		</ul>
		<p class="ai-privacy">{m.aiProviderPrivacy()}</p>
	{/if}
</section>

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
	.ai-list {
		margin-top: 1rem;
		display: grid;
		gap: 0.75rem;
	}
	.ai-row {
		border: 1px solid var(--line);
		border-radius: 0.85rem;
		background: var(--bg-2);
		padding: 0.75rem;
	}
	.ai-row-head {
		display: flex;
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
	.ai-get {
		margin-left: auto;
		display: inline-flex;
		align-items: center;
		gap: 0.2rem;
		font-size: 0.72rem;
		font-weight: 700;
		color: var(--accent);
	}
	.ai-get:hover {
		text-decoration: underline;
		text-underline-offset: 0.2em;
	}
	.ai-fields {
		margin-top: 0.6rem;
		display: grid;
		gap: 0.5rem;
	}
	@media (min-width: 30rem) {
		.ai-fields {
			grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr) auto;
			align-items: end;
		}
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
		background: var(--card);
		padding: 0 0.6rem;
		font-size: 0.8rem;
		color: var(--ink);
	}
	.ai-key {
		font-family: var(--font-mono, monospace);
	}
	.ai-input:focus {
		border-color: var(--accent);
		outline: none;
	}
	.ai-actions {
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
	.ai-remove {
		min-height: 2.35rem;
		border-radius: 999px;
		border: 1px solid var(--line);
		padding: 0 0.8rem;
		font-size: 0.8rem;
		font-weight: 700;
		color: var(--muted);
	}
	.ai-remove:hover {
		border-color: var(--error, #dc2626);
		color: var(--error, #dc2626);
	}
	.ai-notice {
		margin-top: 0.5rem;
		font-size: 0.78rem;
		font-weight: 600;
		color: var(--accent);
	}
	.ai-privacy {
		margin-top: 0.9rem;
		border-top: 1px solid var(--line);
		padding-top: 0.75rem;
		font-size: 0.75rem;
		color: var(--muted);
	}
	@media (prefers-reduced-motion: reduce) {
		.ai-spinner {
			animation: none;
		}
	}
</style>
