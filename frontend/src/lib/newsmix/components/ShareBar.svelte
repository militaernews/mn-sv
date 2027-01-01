<script lang="ts">
	/** What a group is made of: one bar, and a legend whose entries pick a part of it. A part
	 *  keeps its colour whatever is picked. */
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { full } from '#lib/newsmix/format.js';
	import type { NavIcon } from '#lib/sitePages.js';

	interface Part {
		id: string;
		label: string;
		count: number;
		/** A flag in front of the label. */
		sign?: string | null;
		icon?: NavIcon | null;
	}
	interface Props {
		title: string;
		/** Largest part first. */
		parts: readonly Part[];
		/** The picked part, empty for all. */
		value?: string;
	}
	let { title, parts, value = $bindable('') }: Props = $props();

	const locale = $derived(localeState.value);
	/** Colours are given out in a fixed order; the parts after the seventh share a grey. */
	const COLOURS = 7;
	const colour = (i: number) => (i < COLOURS ? `var(--nm-c${i + 1})` : 'var(--nm-other)');

	let opened = $state(false);
	const long = $derived(parts.length > COLOURS + 1);
	const shown = $derived(
		parts
			.map((part, i) => ({ ...part, colour: colour(i), first: i < COLOURS }))
			.filter((part) => !long || opened || part.first || part.id === value)
	);

	/** The part under the pointer or the focus; the others step back. */
	let pointed = $state('');
	const lit = $derived(pointed || value);
</script>

<section aria-label={title}>
	<h3 class="mb-2 text-[0.8rem] font-bold text-muted">{title}</h3>
	<div
		class="flex h-[0.8rem] origin-left gap-[2px] overflow-hidden rounded-[0.3rem] [&>span]:min-w-[3px] [&>span]:basis-0 [&>span]:transition-opacity [&>span]:duration-150 [&>span]:ease-[ease] motion-safe:animate-[nm-share-unroll_520ms_cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:[&>span]:transition-none"
		aria-hidden="true"
	>
		{#each parts as part, i (part.id)}
			<span
				class={[lit && lit !== part.id && 'opacity-25']}
				style:flex-grow={part.count}
				style:background={colour(i)}
			></span>
		{/each}
	</div>
	<div class="mt-[0.55rem] flex flex-wrap gap-x-[0.35rem] gap-y-[0.3rem]">
		{#each shown as part (part.id)}
			{const Icon = $derived(part.icon)}
			{const on = $derived(value === part.id)}
			<button
				type="button"
				class={[
					`relative inline-flex min-h-9 max-w-full items-center gap-[0.4rem] rounded-full border px-[0.6rem] text-left text-[0.8rem] transition-[border-color,background-color] duration-150 ease-[ease] motion-reduce:transition-none after:absolute after:inset-x-0 after:-inset-y-1 after:content-['']`,
					on
						? 'border-accent bg-accent-soft text-strong'
						: 'border-transparent text-inherit hover:border-line hover:bg-page-2'
				]}
				aria-pressed={on}
				aria-label={m.nmFilterMatches({ name: part.label, count: full(part.count, locale) })}
				onclick={() => (value = value === part.id ? '' : part.id)}
				onpointerenter={(event) => event.pointerType === 'mouse' && (pointed = part.id)}
				onpointerleave={() => (pointed = '')}
				onfocus={() => (pointed = part.id)}
				onblur={() => (pointed = '')}
			>
				<span class="size-[0.6rem] flex-none rounded-[0.2rem]" style:background={part.colour}
				></span>
				{#if part.sign}<span>{part.sign}</span>{:else if Icon}<Icon class="size-3.5" />{/if}
				{part.label}
				<b class="tabular-nums text-muted">{full(part.count, locale)}</b>
			</button>
		{/each}
		{#if long}
			<button
				type="button"
				class="relative min-h-9 px-[0.6rem] text-[0.8rem] font-bold text-accent hover:underline after:absolute after:inset-x-0 after:-inset-y-1 after:content-['']"
				aria-expanded={opened}
				onclick={() => (opened = !opened)}
			>
				{opened ? m.intelShowLess() : m.intelShowAll({ count: String(parts.length) })}
			</button>
		{/if}
	</div>
</section>

<style>
	@keyframes -global-nm-share-unroll {
		from {
			transform: scaleX(0);
		}
	}
</style>
