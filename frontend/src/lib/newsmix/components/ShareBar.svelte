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
	<h3>{title}</h3>
	<div class="strip" aria-hidden="true">
		{#each parts as part, i (part.id)}
			<span
				class={[lit && lit !== part.id && 'dim']}
				style:flex-grow={part.count}
				style:background={colour(i)}
			></span>
		{/each}
	</div>
	<div class="key">
		{#each shown as part (part.id)}
			{const Icon = $derived(part.icon)}
			<button
				type="button"
				class="part"
				aria-pressed={value === part.id}
				aria-label={m.nmFilterMatches({ name: part.label, count: full(part.count, locale) })}
				onclick={() => (value = value === part.id ? '' : part.id)}
				onpointerenter={(event) => event.pointerType === 'mouse' && (pointed = part.id)}
				onpointerleave={() => (pointed = '')}
				onfocus={() => (pointed = part.id)}
				onblur={() => (pointed = '')}
			>
				<span class="dot" style:background={part.colour}></span>
				{#if part.sign}<span>{part.sign}</span>{:else if Icon}<Icon class="size-3.5" />{/if}
				{part.label}
				<b>{full(part.count, locale)}</b>
			</button>
		{/each}
		{#if long}
			<button type="button" class="more" aria-expanded={opened} onclick={() => (opened = !opened)}>
				{opened ? m.intelShowLess() : m.intelShowAll({ count: String(parts.length) })}
			</button>
		{/if}
	</div>
</section>

<style>
	h3 {
		margin-bottom: 0.5rem;
		font-size: 0.8rem;
		font-weight: 700;
		color: var(--muted);
	}
	.strip {
		display: flex;
		height: 0.8rem;
		gap: 2px;
		overflow: hidden;
		border-radius: 0.3rem;
		transform-origin: left;
	}
	.strip span {
		min-width: 3px;
		flex-basis: 0;
		transition: opacity 150ms ease;
	}
	.dim {
		opacity: 0.25;
	}
	.key {
		display: flex;
		flex-wrap: wrap;
		gap: 0.3rem 0.35rem;
		margin-top: 0.55rem;
	}
	.part {
		position: relative;
		display: inline-flex;
		min-height: 2.25rem;
		max-width: 100%;
		align-items: center;
		gap: 0.4rem;
		border: 1px solid transparent;
		border-radius: 999px;
		padding-inline: 0.6rem;
		font-size: 0.8rem;
		text-align: left;
		color: inherit;
		transition:
			border-color 150ms ease,
			background-color 150ms ease;
	}
	/* Easier to hit than it looks. */
	.part::after,
	.more::after {
		content: '';
		position: absolute;
		inset: -0.25rem 0;
	}
	.part:hover {
		border-color: var(--line);
		background: var(--bg-2);
	}
	.part[aria-pressed='true'] {
		border-color: var(--accent);
		background: var(--accent-soft);
		color: var(--strong);
	}
	.part b {
		font-variant-numeric: tabular-nums;
		color: var(--muted);
	}
	.dot {
		width: 0.6rem;
		height: 0.6rem;
		flex: none;
		border-radius: 0.2rem;
	}
	.more {
		position: relative;
		min-height: 2.25rem;
		padding-inline: 0.6rem;
		font-size: 0.8rem;
		font-weight: 700;
		color: var(--accent);
	}
	.more:hover {
		text-decoration: underline;
	}
	@media (prefers-reduced-motion: no-preference) {
		.strip {
			animation: unroll 520ms cubic-bezier(0.2, 0.8, 0.2, 1);
		}
	}
	@keyframes unroll {
		from {
			transform: scaleX(0);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.strip span,
		.part {
			transition: none;
		}
	}
</style>
