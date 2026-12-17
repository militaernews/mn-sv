<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';

	type Status = 'idle' | 'loading' | 'shown' | 'signin' | 'upgrade' | 'error';

	let token = $state<string | null>(null);
	let status = $state<Status>('idle');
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
	<div class="mcp-token-bar">
		<span class="mcp-token-name">mn-access</span>
		<div class="mcp-token-actions">
			<button
				type="button"
				onclick={toggle}
				aria-pressed={status === 'shown'}
				disabled={status === 'loading'}
			>
				{status === 'shown' ? m.mcpTokenHide() : m.mcpTokenShow()}
			</button>
			<button type="button" onclick={copy} disabled={!token || status !== 'shown'}>
				{copied ? m.mcpTokenCopied() : m.mcpTokenCopy()}
			</button>
		</div>
	</div>

	<pre><code class:masked={status !== 'shown' || !token}
			>{status === 'shown' && token ? token : '••••••••••••••••••••••••••••••••••••'}</code
		></pre>

	{#if status === 'signin'}
		<p class="mcp-token-message">
			{m.mcpTokenSignIn()}
			<a href="/login">{m.navLogin()}</a>
		</p>
	{:else if status === 'upgrade'}
		<p class="mcp-token-message">
			{m.mcpTokenUpgrade()}
			<a href="/pricing">Max</a>
		</p>
	{:else if status === 'error'}
		<p class="mcp-token-message">{m.mcpTokenError()}</p>
	{:else}
		<p class="mcp-token-message">{m.mcpTokenNote()}</p>
	{/if}
</div>

<style>
	.mcp-token {
		margin-top: 0.75rem;
		overflow: hidden;
		border: 1px solid var(--line);
		border-radius: 0.875rem;
		background: var(--code);
	}
	.mcp-token-bar {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.35rem 0.5rem;
		border-bottom: 1px solid var(--line);
		padding: 0.4rem 0.5rem 0.4rem 0.9rem;
	}
	.mcp-token-name {
		font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
		font-size: 0.7rem;
		font-weight: 700;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--muted);
	}
	.mcp-token-actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.35rem;
	}
	.mcp-token-actions button {
		min-height: 2rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--card);
		padding: 0.2rem 0.65rem;
		font-size: 0.75rem;
		font-weight: 700;
		color: var(--muted);
		transition:
			color 150ms ease,
			border-color 150ms ease;
	}
	.mcp-token-actions button:hover:not(:disabled) {
		border-color: var(--accent);
		color: var(--accent);
	}
	.mcp-token-actions button:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.mcp-token-actions button:disabled {
		opacity: 0.5;
	}
	.mcp-token pre {
		overflow-x: auto;
		padding: 0.8rem 0.9rem;
		font-size: 0.8rem;
		line-height: 1.6;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}
	.mcp-token code {
		font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
	}
	.mcp-token code.masked {
		letter-spacing: 0.1em;
		color: var(--muted);
		user-select: none;
	}
	.mcp-token-message {
		border-top: 1px solid var(--line);
		padding: 0.5rem 0.9rem;
		font-size: 0.75rem;
		line-height: 1.6;
		color: var(--muted);
	}
	.mcp-token-message a {
		font-weight: 700;
		color: var(--accent);
	}
	.mcp-token-message a:hover {
		text-decoration: underline;
	}
</style>
