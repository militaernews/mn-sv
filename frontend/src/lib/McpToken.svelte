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

	const actionButton =
		'btn h-auto min-h-8 rounded-full border border-line bg-card px-[0.65rem] py-[0.2rem] text-[0.75rem] font-bold text-muted shadow-none transition-colors duration-150 ease-[ease] hover:border-accent hover:bg-card hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none';
	const mono = '[font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace]';
	const masked = $derived(status !== 'shown' || !token);
</script>

<div class="mt-3 overflow-hidden rounded-[0.875rem] border border-line bg-code">
	<div
		class="flex flex-wrap items-center justify-between gap-x-2 gap-y-[0.35rem] border-b border-line py-[0.4rem] pr-2 pl-[0.9rem]"
	>
		<span class="text-[0.7rem] font-bold tracking-[0.08em] text-muted uppercase {mono}"
			>mn-access</span
		>
		<div class="flex flex-wrap gap-[0.35rem]">
			<button
				type="button"
				class={actionButton}
				onclick={toggle}
				aria-pressed={status === 'shown'}
				disabled={status === 'loading'}
			>
				{status === 'shown' ? m.mcpTokenHide() : m.mcpTokenShow()}
			</button>
			<button
				type="button"
				class={actionButton}
				onclick={copy}
				disabled={!token || status !== 'shown'}
			>
				{copied ? m.mcpTokenCopied() : m.mcpTokenCopy()}
			</button>
		</div>
	</div>

	<pre
		class="overflow-x-auto px-[0.9rem] py-[0.8rem] text-[0.8rem] leading-[1.6] whitespace-pre-wrap [overflow-wrap:anywhere]"><code
			class={[mono, masked && 'text-muted [letter-spacing:0.1em] select-none']}
			>{status === 'shown' && token ? token : '••••••••••••••••••••••••••••••••••••'}</code
		></pre>

	{#if status === 'signin'}
		<p class="border-t border-line px-[0.9rem] py-2 text-[0.75rem] leading-[1.6] text-muted">
			{m.mcpTokenSignIn()}
			<a
				href="/login"
				class="link no-underline hover:underline font-bold text-accent focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-accent"
				>{m.navLogin()}</a
			>
		</p>
	{:else if status === 'upgrade'}
		<p class="border-t border-line px-[0.9rem] py-2 text-[0.75rem] leading-[1.6] text-muted">
			{m.mcpTokenUpgrade()}
			<a
				href="/pricing"
				class="link no-underline hover:underline font-bold text-accent focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-accent"
				>Max</a
			>
		</p>
	{:else if status === 'error'}
		<p class="border-t border-line px-[0.9rem] py-2 text-[0.75rem] leading-[1.6] text-muted">
			{m.mcpTokenError()}
		</p>
	{:else}
		<p class="border-t border-line px-[0.9rem] py-2 text-[0.75rem] leading-[1.6] text-muted">
			{m.mcpTokenNote()}
		</p>
	{/if}
</div>
