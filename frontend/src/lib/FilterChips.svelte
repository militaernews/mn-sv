<script lang="ts" generics="T extends string">
	/** A row of choices where one is on. It stays on one line and scrolls sideways where the
	 *  screen is narrow; the edge fades out as long as there is more. */
	import type { NavIcon } from './sitePages.js';

	interface Chip<Id extends string = string> {
		id: Id;
		label: string;
		count?: number;
		icon?: NavIcon;
		/** Makes the choice a link to a page of its own instead of a button. */
		href?: string;
	}

	let {
		options,
		value = $bindable(),
		label,
		small = false,
		onpick
	}: {
		options: readonly Chip<T>[];
		value: T;
		/** What is being chosen, for screen readers. */
		label: string;
		/** Quieter chips, for a second row below the main one. */
		small?: boolean;
		onpick?: (id: T) => void;
	} = $props();

	let row = $state<HTMLElement>();

	/** Centres a choice by moving the row only, never the page. */
	function centre(chip: HTMLElement | null, behavior: ScrollBehavior = 'auto') {
		if (!row || !chip) return;
		const left = chip.offsetLeft - (row.clientWidth - chip.offsetWidth) / 2;
		row.scrollTo({ left, behavior });
	}

	const chosen = () => row?.querySelector<HTMLElement>('[data-on]') ?? null;

	function pick(id: T, button: HTMLElement) {
		value = id;
		centre(button);
		onpick?.(id);
	}

	/** Which ends have more to scroll to. */
	let before = $state(false);
	let after = $state(false);
	function measure() {
		if (!row) return;
		before = row.scrollLeft > 4;
		after = row.scrollLeft + row.clientWidth < row.scrollWidth - 4;
	}
	$effect(() => {
		if (!row) return;
		void options;
		// A shared link can open with a choice that is out of sight.
		centre(chosen(), 'instant');
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(row);
		return () => observer.disconnect();
	});
	$effect(() => {
		// A choice made elsewhere on the page has to come into view as well.
		void value;
		centre(chosen());
	});

	const chipBase =
		'inline-flex flex-none items-center gap-2 rounded-full border font-bold whitespace-nowrap transition-[border-color,background-color,color,transform] duration-150 active:scale-[0.96] motion-reduce:transition-none motion-reduce:active:scale-100';
	const chipSmall = `relative min-h-9 px-[0.8rem] text-[0.8rem] after:absolute after:inset-x-0 after:top-[-0.25rem] after:bottom-[-0.25rem] after:content-['']`;
	const chipTone = (on: boolean, small: boolean) =>
		on
			? small
				? 'border-accent bg-accent-soft text-accent'
				: 'border-accent bg-accent text-accent-ink'
			: 'border-line bg-card text-strong hover:border-accent';
	const countCls =
		'motion-safe:animate-[count-in_240ms_ease-out] rounded-full bg-[color-mix(in_srgb,currentColor_14%,transparent)] px-[0.45rem] text-[0.75rem] tabular-nums';
</script>

<div
	bind:this={row}
	class={[
		'relative m-[-0.35rem] flex min-w-0 overflow-x-auto p-[0.35rem] motion-safe:scroll-smooth [mask-image:linear-gradient(to_right,transparent,black_var(--from),black_calc(100%_-_var(--to)),transparent)] [scrollbar-width:none]',
		small ? 'gap-[0.35rem]' : 'gap-2'
	]}
	style:--from={before ? '2rem' : '0rem'}
	style:--to={after ? '2rem' : '0rem'}
	role="group"
	aria-label={label}
	onscroll={measure}
>
	{#each options as option (option.id)}
		{const on = $derived(value === option.id)}
		{#if option.href}
			<a
				class={[chipBase, small ? chipSmall : 'min-h-11 px-4 text-sm', chipTone(on, small)]}
				href={option.href}
				onclick={() => onpick?.(option.id)}
				aria-current={on ? (option.href.startsWith('#') ? 'location' : 'page') : undefined}
				data-on={on || undefined}>{@render inside(option)}</a
			>
		{:else}
			<button
				type="button"
				class={[chipBase, small ? chipSmall : 'min-h-11 px-4 text-sm', chipTone(on, small)]}
				aria-pressed={on}
				data-on={on || undefined}
				onclick={(event) => pick(option.id, event.currentTarget)}>{@render inside(option)}</button
			>
		{/if}
	{/each}
</div>

{#snippet inside(option: Chip<T>)}
	{const Icon = $derived(option.icon)}
	{#if Icon}<Icon class="size-4" aria-hidden="true" />{/if}
	{option.label}
	{#if option.count !== undefined}
		{#key option.count}<span class={countCls}>{option.count}</span>{/key}
	{/if}
{/snippet}

<style>
	@keyframes -global-count-in {
		from {
			opacity: 0;
			transform: translateY(-4px);
		}
	}
</style>
