<script lang="ts">
	/** The contents of a guide on small screens: a bar that stays below the site header, names
	 *  the section being read and shows how far one has come. */
	import IconChevronDown from '~icons/lucide/chevron-down';
	import IconListTree from '~icons/lucide/list-tree';
	import DocContents from './DocContents.svelte';
	import { m } from './paraglide/messages.js';
	import type { TocEntry } from './server/content/docs.js';

	let {
		toc,
		active,
		progress
	}: {
		toc: TocEntry[];
		active: string;
		/** 0 to 1. */
		progress: number;
	} = $props();

	const section = $derived(toc.find((entry) => entry.id === active)?.text);
	const started = $derived(progress > 0.01);

	let bar = $state<HTMLElement>();
	let panel = $state<HTMLElement>();
	let open = $state(false);
	let place = $state('');

	/** The panel lives in the top layer, so it is placed below the bar when it opens. */
	function updatePlace() {
		if (!bar) return;
		const box = bar.getBoundingClientRect();
		place = `top:${box.bottom + 6}px;left:${box.left}px;width:${box.width}px;max-height:${Math.max(160, window.innerHeight - box.bottom - 24)}px`;
	}

	function beforeToggle(event: ToggleEvent) {
		if (event.newState !== 'open' || !bar) return;
		updatePlace();
	}

	$effect(() => {
		if (!open) return;
		const onMove = () => updatePlace();
		window.addEventListener('resize', onMove);
		window.addEventListener('scroll', onMove, { passive: true });
		return () => {
			window.removeEventListener('resize', onMove);
			window.removeEventListener('scroll', onMove);
		};
	});
</script>

<div
	class="sticky top-[calc(var(--site-header)_+_0.5rem)] z-20 mt-6 overflow-hidden rounded-[0.9rem] border border-line bg-glass backdrop-blur-[14px]"
	bind:this={bar}
>
	<button
		type="button"
		class="flex min-h-[2.875rem] w-full items-center gap-[0.6rem] px-[0.9rem] text-left text-sm font-bold text-strong focus-visible:rounded-[0.9rem] focus-visible:outline-offset-[-3px]"
		popovertarget="doc-contents"
		aria-controls="doc-contents"
		aria-expanded={open}
	>
		<IconListTree class="size-4 shrink-0 text-accent" aria-hidden="true" />
		<span class="min-w-0 flex-1">
			{#key started ? section : ''}
				<span
					class="block overflow-hidden text-ellipsis whitespace-nowrap motion-safe:animate-[name-in_200ms_ease-out]"
					>{started && section ? section : m.docsOnThisPage()}</span
				>
			{/key}
		</span>
		{#if started}
			<span class="text-xs text-muted tabular-nums" aria-hidden="true"
				>{Math.round(progress * 100)}%</span
			>
		{/if}
		<IconChevronDown
			class={['size-4 shrink-0 transition-transform', open && 'rotate-180']}
			aria-hidden="true"
		/>
	</button>
	<span
		class="absolute right-0 bottom-0 left-0 h-0.5 origin-left bg-accent"
		style:transform="scaleX({progress})"
		aria-hidden="true"
	></span>
</div>

<nav
	bind:this={panel}
	id="doc-contents"
	popover
	class="fixed inset-auto m-0 overflow-y-auto overscroll-contain rounded-2xl border border-line bg-card p-4 text-ink shadow-[0_18px_50px_rgb(0_0_0_/_0.28)] motion-safe:opacity-0 motion-safe:[transform:translateY(-6px)] motion-safe:[transition:opacity_160ms_ease-out,transform_160ms_ease-out,overlay_160ms_allow-discrete,display_160ms_allow-discrete] [&:popover-open]:opacity-100 [&:popover-open]:[transform:none] motion-safe:starting:[&:popover-open]:opacity-0 motion-safe:starting:[&:popover-open]:[transform:translateY(-6px)] [@media(any-pointer:coarse)]:[&_a]:py-[0.65rem]"
	aria-label={m.docsOnThisPage()}
	style={place}
	onbeforetoggle={beforeToggle}
	ontoggle={(event) => (open = event.newState === 'open')}
>
	<DocContents {toc} {active} onpick={() => panel?.hidePopover()} />
</nav>

<style>
	@keyframes -global-name-in {
		from {
			opacity: 0;
			transform: translateY(5px);
		}
	}
</style>
