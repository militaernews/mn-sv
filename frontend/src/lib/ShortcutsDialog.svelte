<script lang="ts">
	/** The "?" overview of every key that works here, plus the "G then letter" jumps. */
	import { goto } from '$app/navigation';
	import IconKeyboard from '~icons/lucide/keyboard';
	import IconX from '~icons/lucide/x';
	import { m } from './paraglide/messages.js';
	import { localeState } from './locale.svelte.js';
	import { SITE_PAGES } from './sitePages.js';
	import { isTyping, modKey, shortcuts } from './shortcuts.svelte.js';
	import { viewer } from './viewer.svelte.js';

	let dialog = $state<HTMLDialogElement>();
	let mod = $state('Ctrl');
	/** Set after "G": the next letter picks the page. */
	let waiting = $state(false);
	let timer: ReturnType<typeof setTimeout> | undefined;

	const jumps = $derived(
		SITE_PAGES.filter((page) => page.key && (page.need !== 'session' || viewer.signedIn))
	);

	$effect(() => {
		mod = modKey();
	});

	$effect(() => {
		if (!dialog) return;
		if (shortcuts.open && !dialog.open) dialog.showModal();
		if (!shortcuts.open && dialog.open) dialog.close();
	});

	function stopWaiting() {
		waiting = false;
		clearTimeout(timer);
	}

	function onkeydown(event: KeyboardEvent) {
		if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
		if (isTyping(event.target)) return;
		// Another dialog is open: its keys come first.
		if (document.querySelector('dialog[open]') && !shortcuts.open) return;
		if (event.key === '?') {
			event.preventDefault();
			shortcuts.open = !shortcuts.open;
			return;
		}
		const key = event.key.toLowerCase();
		if (waiting) {
			stopWaiting();
			const target = jumps.find((page) => page.key === key);
			if (!target) return;
			event.preventDefault();
			shortcuts.open = false;
			void goto(target.href);
			return;
		}
		if (key === 'g') {
			waiting = true;
			timer = setTimeout(stopWaiting, 1500);
		}
	}
</script>

<svelte:window {onkeydown} />

{#key localeState.value}
	<dialog
		bind:this={dialog}
		class="keys"
		closedby="any"
		aria-labelledby="keys-title"
		onclose={() => (shortcuts.open = false)}
	>
		<div class="keys-head">
			<IconKeyboard class="size-5 text-[var(--accent)]" aria-hidden="true" />
			<h1 id="keys-title">{m.toolsShortcuts()}</h1>
			<button type="button" class="keys-close" onclick={() => (shortcuts.open = false)}>
				<IconX class="size-4" aria-hidden="true" />
				<span class="sr-only">{m.uiClose()}</span>
			</button>
		</div>

		{#if shortcuts.page.length}
			<h2>{m.shortcutsHere()}</h2>
			<dl>
				{#each shortcuts.page as item (item.keys.join())}
					<div class="keys-row">
						<dt>{item.label()}</dt>
						<dd>
							{#each item.keys as key (key)}<kbd>{key}</kbd>{/each}
						</dd>
					</div>
				{/each}
			</dl>
		{/if}

		<h2>{m.shortcutsEverywhere()}</h2>
		<dl>
			<div class="keys-row">
				<dt>{m.shortcutsSearch()}</dt>
				<dd><kbd>{mod}</kbd><kbd>K</kbd></dd>
			</div>
			<div class="keys-row">
				<dt>{m.toolsShortcutHelp()}</dt>
				<dd><kbd>?</kbd></dd>
			</div>
		</dl>

		<h2>{m.shortcutsGo()}</h2>
		<p class="keys-hint">{m.shortcutsGoHint()}</p>
		<ul class="keys-jumps">
			{#each jumps as page (page.href)}
				{const Icon = $derived(page.icon)}
				<li>
					<a href={page.href} onclick={() => (shortcuts.open = false)}>
						<Icon class="size-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
						<span class="min-w-0 flex-1 truncate">{page.label()}</span>
						<kbd>{page.key?.toUpperCase()}</kbd>
					</a>
				</li>
			{/each}
		</ul>
	</dialog>

	{#if waiting}
		<!-- Feedback for the half-typed jump; screen readers get the overview instead. -->
		<div class="keys-pending" aria-hidden="true"><kbd>G</kbd> <span>…</span></div>
	{/if}
{/key}

<style>
	.keys {
		margin: auto;
		width: min(30rem, calc(100vw - 2rem));
		max-height: min(42rem, calc(100dvh - 2rem));
		overflow-y: auto;
		overscroll-behavior: contain;
		border: 1px solid var(--line);
		border-radius: 1.25rem;
		background: var(--card);
		padding: 1.25rem;
		color: var(--ink);
		box-shadow: 0 24px 80px rgb(0 0 0 / 0.3);
	}
	.keys::backdrop {
		overflow: hidden;
		overscroll-behavior: contain;
		background: rgb(4 10 20 / 0.5);
		backdrop-filter: blur(4px);
	}
	.keys-head {
		display: flex;
		align-items: center;
		gap: 0.6rem;
	}
	.keys-head h1 {
		flex: 1;
		font-family: var(--font-sans);
		font-size: 1.1rem;
		font-weight: 800;
		letter-spacing: 0;
		color: var(--strong);
	}
	.keys-close {
		display: grid;
		place-items: center;
		width: 2.75rem;
		height: 2.75rem;
		margin: -0.6rem -0.6rem -0.6rem 0;
		border-radius: 999px;
		color: var(--muted);
	}
	.keys-close:hover {
		background: var(--bg-2);
		color: var(--strong);
	}
	h2 {
		margin-top: 1.1rem;
		font-size: 0.72rem;
		font-weight: 800;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--muted);
	}
	dl {
		margin-top: 0.4rem;
	}
	.keys-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		padding: 0.4rem 0;
		font-size: 0.9rem;
	}
	.keys-row + .keys-row {
		border-top: 1px solid color-mix(in srgb, var(--line) 60%, transparent);
	}
	dd {
		display: flex;
		flex-shrink: 0;
		gap: 0.25rem;
	}
	kbd {
		min-width: 1.6rem;
		border: 1px solid var(--line);
		border-bottom-width: 2px;
		border-radius: 0.4rem;
		background: var(--bg-2);
		padding: 0.1rem 0.4rem;
		text-align: center;
		font-family: inherit;
		font-size: 0.72rem;
		font-weight: 700;
		color: var(--strong);
	}
	.keys-hint {
		margin-top: 0.25rem;
		font-size: 0.85rem;
		color: var(--muted);
	}
	.keys-jumps {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(12rem, 1fr));
		gap: 0.35rem;
		margin-top: 0.6rem;
	}
	.keys-jumps a {
		display: flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.6rem;
		border: 1px solid var(--line);
		border-radius: 0.75rem;
		padding: 0 0.7rem;
		font-size: 0.88rem;
		font-weight: 600;
		color: var(--strong);
		transition: border-color 150ms ease;
	}
	.keys-jumps a:hover {
		border-color: var(--accent);
	}
	.keys-pending {
		position: fixed;
		inset: auto 0 1.5rem;
		z-index: 90;
		display: flex;
		width: fit-content;
		align-items: center;
		gap: 0.4rem;
		margin-inline: auto;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--card);
		padding: 0.4rem 0.8rem;
		box-shadow: 0 10px 30px rgb(0 0 0 / 0.2);
	}
	@media (prefers-reduced-motion: no-preference) {
		.keys[open] {
			animation: keys-in 180ms cubic-bezier(0.2, 1, 0.3, 1) both;
		}
		.keys-pending {
			animation: keys-in 120ms ease-out both;
		}
	}
	@keyframes keys-in {
		from {
			opacity: 0;
			transform: translateY(8px) scale(0.98);
		}
	}
</style>
