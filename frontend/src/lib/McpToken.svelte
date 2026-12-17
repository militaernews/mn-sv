<script lang="ts">
	import IconCheck from '~icons/lucide/check';
	import IconCopy from '~icons/lucide/copy';
	import IconEye from '~icons/lucide/eye';
	import IconEyeOff from '~icons/lucide/eye-off';
	import { m } from '#lib/paraglide/messages.js';

	type State = 'idle' | 'loading' | 'shown' | 'signin' | 'upgrade' | 'error';

	let token = $state<string | null>(null);
	let status = $state<State>('idle');
	let copied = $state(false);

	async function toggle() {
		if (status === 'shown') {
			status = 'idle';
			return;
		}
		if (token) {
			status = 'shown';
			return;
		}
		status = 'loading';
		try {
			const response = await fetch('/api/mcp-token', { headers: { accept: 'application/json' } });
			if (response.status === 401) {
				status = 'signin';
				return;
			}
			if (response.status === 403) {
				status = 'upgrade';
				return;
			}
			if (!response.ok) {
				status = 'error';
				return;
			}
			const body = (await response.json()) as { token?: string };
			token = body.token ?? null;
			status = token ? 'shown' : 'error';
		} catch {
			status = 'error';
		}
	}

	async function copy() {
		if (!token) return;
		try {
			await navigator.clipboard.writeText(token);
			copied = true;
			setTimeout(() => (copied = false), 1800);
		} catch {
			// Clipboard blocked: the token is visible and can be selected by hand.
		}
	}
</script>

<div class="mcp-token">
	<div class="flex flex-wrap items-center justify-between gap-2">
		<p class="text-sm font-bold text-[var(--strong)]">{m.mcpTokenTitle()}</p>
		<button
			type="button"
			class="mcp-token-button"
			aria-pressed={status === 'shown'}
			onclick={toggle}
			disabled={status === 'loading'}
		>
			{#if status === 'shown'}
				<IconEyeOff class="size-4" aria-hidden="true" />
				{m.mcpTokenHide()}
			{:else}
				<IconEye class="size-4" aria-hidden="true" />
				{m.mcpTokenShow()}
			{/if}
		</button>
	</div>

	{#if status === 'shown' && token}
		<div class="mt-3 flex flex-wrap items-start gap-2">
			<code class="mcp-token-value">{token}</code>
			<button type="button" class="mcp-token-button shrink-0" onclick={copy}>
				{#if copied}
					<IconCheck class="size-4" aria-hidden="true" />
					{m.mcpTokenCopied()}
				{:else}
					<IconCopy class="size-4" aria-hidden="true" />
					{m.mcpTokenCopy()}
				{/if}
			</button>
		</div>
	{:else if status === 'signin'}
		<p class="mt-2 text-sm text-[var(--muted)]">
			{m.mcpTokenSignIn()}
			<a class="font-semibold text-[var(--accent)] hover:underline" href="/login">{m.navLogin()}</a>
		</p>
	{:else if status === 'upgrade'}
		<p class="mt-2 text-sm text-[var(--muted)]">
			{m.mcpTokenUpgrade()}
			<a class="font-semibold text-[var(--accent)] hover:underline" href="/pricing">Max</a>
		</p>
	{:else if status === 'error'}
		<p class="mt-2 text-sm text-[var(--muted)]">{m.mcpTokenError()}</p>
	{/if}

	<p class="mt-2 text-xs leading-relaxed text-[var(--muted)]">{m.mcpTokenNote()}</p>
</div>

<style>
	.mcp-token {
		margin-top: 0.75rem;
		border: 1px solid var(--line);
		border-radius: 0.9rem;
		background: var(--card);
		padding: 0.85rem 1rem;
	}
	.mcp-token-button {
		display: inline-flex;
		min-height: 2.25rem;
		align-items: center;
		gap: 0.4rem;
		border: 1px solid var(--line);
		border-radius: 0.55rem;
		padding: 0.25rem 0.7rem;
		font-size: 0.8rem;
		font-weight: 700;
		color: var(--strong);
		transition:
			border-color 120ms ease,
			color 120ms ease,
			background-color 120ms ease;
	}
	.mcp-token-button:hover:not(:disabled) {
		border-color: var(--accent);
		background: var(--accent-soft);
		color: var(--accent);
	}
	.mcp-token-button:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.mcp-token-button:disabled {
		opacity: 0.6;
	}
	.mcp-token-value {
		min-width: 0;
		flex: 1 1 12rem;
		border-radius: 0.55rem;
		background: var(--bg-2);
		padding: 0.45rem 0.6rem;
		font-size: 0.75rem;
		line-height: 1.5;
		overflow-wrap: anywhere;
		color: var(--ink);
		user-select: all;
	}
</style>
