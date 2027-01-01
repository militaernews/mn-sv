<script lang="ts">
	/** Jumps between the parts of a long page and says which one is on screen. Once the head of
	 *  the page is gone, the bar also says whom the page is about. */
	import type { Snippet } from 'svelte';
	import FilterChips from '#lib/FilterChips.svelte';
	import { m } from '#lib/paraglide/messages.js';

	interface Props {
		parts: { id: string; label: string }[];
		/** Id of the part on screen. */
		active: string;
		/** The head of the page is out of sight. */
		away: boolean;
		who: Snippet;
	}
	let { parts, active, away, who }: Props = $props();

	/** The part that was jumped to stays marked until the reader moves on: short parts at the end
	 *  of the page never reach the top of the screen. */
	let picked = $state<string | null>(null);
	const release = () => (picked = null);
</script>

<svelte:window
	onwheel={release}
	ontouchmove={release}
	onpointerdown={release}
	onkeydown={release}
/>

<nav
	class={[
		'sticky top-[var(--sticky-top)] z-30 flex min-w-0 items-center rounded-full border border-line bg-glass px-[0.6rem] py-[0.15rem] backdrop-blur-[14px] transition-shadow duration-200 ease-[ease] motion-reduce:transition-none',
		away && 'shadow-[0_10px_30px_-16px_rgb(0_0_0/0.5)]'
	]}
	aria-label={m.docsOnThisPage()}
	data-sveltekit-replacestate
>
	<button
		type="button"
		class={[
			'grid min-w-0 min-h-11 flex-none items-center rounded-full text-left [transition:grid-template-columns_220ms_ease,opacity_180ms_ease,margin_220ms_ease] motion-reduce:transition-none [&>*]:min-w-0 [&>*]:overflow-hidden',
			away ? 'mr-[0.6rem] grid-cols-[1fr] opacity-100' : 'grid-cols-[0fr] opacity-0'
		]}
		title={m.toTop()}
		aria-label={m.toTop()}
		inert={!away}
		onclick={() => window.scrollTo({ top: 0 })}
	>
		{@render who()}
	</button>
	<div class="min-w-0 flex-1">
		<FilterChips
			label={m.docsOnThisPage()}
			options={parts.map((part) => ({ ...part, href: `#${part.id}` }))}
			value={picked ?? active}
			onpick={(id) => (picked = id)}
			small
		/>
	</div>
</nav>
