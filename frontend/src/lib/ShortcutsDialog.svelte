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
		shortcuts.jumping = false;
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
		if (shortcuts.jumping) {
			stopWaiting();
			const target = jumps.find((page) => page.key === key);
			if (!target) return;
			event.preventDefault();
			shortcuts.open = false;
			void goto(target.href);
			return;
		}
		if (key === 'g') {
			shortcuts.jumping = true;
			timer = setTimeout(stopWaiting, 1500);
		}
	}

	const keyCap =
		'min-w-[1.6rem] rounded-[0.4rem] border border-line border-b-2 bg-page-2 px-[0.4rem] py-[0.1rem] text-center [font-family:inherit] text-[0.72rem] font-bold text-strong';
	const sectionHead =
		'mt-[1.1rem] text-[0.72rem] font-extrabold tracking-[0.08em] text-muted uppercase';
	const row =
		'flex items-center justify-between gap-4 py-[0.4rem] text-[0.9rem] [&+&]:[border-top:1px_solid_color-mix(in_srgb,var(--line)_60%,transparent)]';
</script>

<svelte:window {onkeydown} />

{#key localeState.value}
	<dialog
		bind:this={dialog}
		class="m-auto max-h-[min(42rem,calc(100dvh_-_2rem))] w-[min(30rem,calc(100vw_-_2rem))] overflow-y-auto overscroll-contain rounded-[1.25rem] border border-line bg-card p-5 text-ink shadow-[0_24px_80px_rgb(0_0_0/0.3)] [&::backdrop]:overflow-hidden [&::backdrop]:overscroll-contain [&::backdrop]:bg-[rgb(4_10_20/0.5)] [&::backdrop]:[backdrop-filter:blur(4px)] motion-safe:[&[open]]:animate-[keys-in_180ms_cubic-bezier(0.2,1,0.3,1)_both]"
		closedby="any"
		aria-labelledby="keys-title"
		onclose={() => (shortcuts.open = false)}
	>
		<div class="flex items-center gap-[0.6rem]">
			<IconKeyboard class="size-5 text-accent" aria-hidden="true" />
			<h2
				id="keys-title"
				class="mt-[1.1rem] flex-1 [font-family:var(--font-sans)] text-[1.1rem] font-extrabold tracking-[0] text-strong uppercase"
			>
				{m.toolsShortcuts()}
			</h2>
			<button
				type="button"
				class="grid size-11 place-items-center rounded-full text-muted [margin:-0.6rem_-0.6rem_-0.6rem_0] hover:bg-page-2 hover:text-strong"
				onclick={() => (shortcuts.open = false)}
			>
				<IconX class="size-4" aria-hidden="true" />
				<span class="sr-only">{m.uiClose()}</span>
			</button>
		</div>

		{#if shortcuts.page.length}
			<h2 class={sectionHead}>{m.shortcutsHere()}</h2>
			<dl class="mt-[0.4rem]">
				{#each shortcuts.page as item (item.keys.join())}
					<div class={row}>
						<dt>{item.label()}</dt>
						<dd class="flex shrink-0 gap-1">
							{#each item.keys as key (key)}<kbd class={keyCap}>{key}</kbd>{/each}
						</dd>
					</div>
				{/each}
			</dl>
		{/if}

		<h2 class={sectionHead}>{m.shortcutsEverywhere()}</h2>
		<dl class="mt-[0.4rem]">
			<div class={row}>
				<dt>{m.shortcutsSearch()}</dt>
				<dd class="flex shrink-0 gap-1">
					<kbd class={keyCap}>{mod}</kbd><kbd class={keyCap}>K</kbd>
				</dd>
			</div>
			<div class={row}>
				<dt>{m.toolsShortcutHelp()}</dt>
				<dd class="flex shrink-0 gap-1"><kbd class={keyCap}>?</kbd></dd>
			</div>
		</dl>

		<h2 class={sectionHead}>{m.shortcutsGo()}</h2>
		<p class="mt-1 text-[0.85rem] text-muted">{m.shortcutsGoHint()}</p>
		<ul class="mt-[0.6rem] grid grid-cols-[repeat(auto-fill,minmax(12rem,1fr))] gap-[0.35rem]">
			{#each jumps as page (page.href)}
				{const Icon = $derived(page.icon)}
				<li>
					<a
						href={page.href}
						class="flex min-h-11 items-center gap-[0.6rem] rounded-xl border border-line px-[0.7rem] text-[0.88rem] font-semibold text-strong transition-[border-color] duration-150 hover:border-accent motion-reduce:transition-none"
						onclick={() => (shortcuts.open = false)}
					>
						<Icon class="size-4 shrink-0 text-accent" aria-hidden="true" />
						<span class="min-w-0 flex-1 truncate">{page.label()}</span>
						<kbd class={keyCap}>{page.key?.toUpperCase()}</kbd>
					</a>
				</li>
			{/each}
		</ul>
	</dialog>

	{#if shortcuts.jumping}
		<!-- Feedback for the half-typed jump; screen readers get the overview instead. -->
		<div
			class="fixed inset-x-0 bottom-6 z-[90] mx-auto flex w-fit items-center gap-[0.4rem] rounded-full border border-line bg-card px-[0.8rem] py-[0.4rem] shadow-[0_10px_30px_rgb(0_0_0/0.2)] motion-safe:animate-[keys-in_120ms_ease-out_both]"
			aria-hidden="true"
		>
			<kbd class={keyCap}>G</kbd> <span>…</span>
		</div>
	{/if}
{/key}

<style>
	@keyframes -global-keys-in {
		from {
			opacity: 0;
			transform: translateY(8px) scale(0.98);
		}
	}
</style>
