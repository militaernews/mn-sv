<script lang="ts">
	/** What was searched before in this browser. A press repeats it. */
	import { onMount } from 'svelte';
	import { flip } from 'svelte/animate';
	import IconText from '~icons/lucide/text-search';
	import IconX from '~icons/lucide/x';
	import { ago } from '#lib/convert/time.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { full } from '#lib/newsmix/format.js';
	import { m } from '#lib/paraglide/messages.js';
	import { toasts } from '#lib/toast.svelte.js';
	import { desk } from '../desk.svelte.js';
	import type { PastSearch } from '../past.js';
	import { past } from '../past.svelte.js';

	const FEW = 6;
	const locale = $derived(localeState.value);
	let all = $state(false);
	let now = $state(0);
	onMount(() => {
		past.ensureLoaded();
		now = Date.now();
	});
	const shown = $derived(all ? past.list : past.list.slice(0, FEW));

	function outcome({ first, found }: PastSearch): string {
		if (first) return m.vizFirstSeen({ when: ago(first, now, locale) });
		return found ? m.vizFound({ count: full(found, locale) }) : m.vizNothing();
	}

	/** Takes entries away and offers to put them back. */
	function without(change: () => void, message: string) {
		const before = past.list;
		change();
		toasts.show(message, {
			tone: 'info',
			action: { label: m.toastUndo(), run: () => past.set(before) }
		});
	}
</script>

{#if past.list.length && now}
	<section aria-labelledby="viz-past">
		<header class="flex flex-wrap items-baseline gap-x-[0.8rem] gap-y-0">
			<h2 id="viz-past" class="text-[1.15rem] font-extrabold text-strong">{m.vizPast()}</h2>
			<p class="flex-1 text-[0.85rem] whitespace-nowrap text-muted">{m.vizPastHint()}</p>
			<button
				type="button"
				class="quiet min-h-11 text-sm font-bold text-accent hover:underline hover:underline-offset-[0.25em]"
				onclick={() => without(() => past.set([]), m.vizPastCleared())}
			>
				{m.uiClear()}
			</button>
		</header>
		<ul
			class="grid grid-cols-[repeat(auto-fill,minmax(min(100%,10.2rem),1fr))] gap-3 max-[40rem]:grid-cols-2"
		>
			{#each shown as entry (entry.id)}
				<li class="group relative" animate:flip={{ duration: 200 }}>
					<button
						type="button"
						class="again grid h-full w-full content-start rounded-[1.1rem] border border-line bg-card px-2 pt-2 pb-3 text-left transition-[border-color,transform,translate,scale] duration-150 hover:-translate-y-0.5 hover:border-accent active:scale-[0.98] motion-reduce:transition-none motion-reduce:hover:translate-y-0 motion-reduce:active:scale-100"
						onclick={() => void desk.repeat(entry)}
					>
						<span
							class="thumb grid aspect-[3/2] place-items-center overflow-hidden rounded-xl bg-page-2 text-accent"
						>
							{#if entry.picture}
								<img class="h-full w-full object-cover" src={entry.picture} alt="" loading="lazy" />
							{:else}
								<IconText class="size-7" aria-hidden="true" />
							{/if}
						</span>
						<strong class="mt-[0.55rem] truncate px-[0.3rem] text-[0.9rem] text-strong"
							>{entry.text}</strong
						>
						<span
							class={[
								'told truncate px-[0.3rem] text-[0.8rem]',
								entry.first ? 'known font-bold text-accent' : 'text-ink'
							]}>{outcome(entry)}</span
						>
						<small class="truncate px-[0.3rem] text-xs text-muted"
							>{ago(entry.at, now, locale)}</small
						>
					</button>
					<button
						type="button"
						class="forget absolute top-[0.7rem] right-[0.7rem] grid size-8 place-items-center rounded-full bg-[rgb(4_10_20/0.62)] text-white opacity-0 transition-opacity duration-150 after:absolute after:inset-[-0.4rem] after:content-[''] group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100! motion-reduce:transition-none"
						aria-label={m.vizPastForget({ name: entry.text })}
						onclick={() => without(() => past.remove(entry.id), entry.text)}
					>
						<IconX class="size-4" aria-hidden="true" />
					</button>
				</li>
			{/each}
		</ul>
		{#if past.list.length > FEW}
			<button
				type="button"
				class="quiet min-h-11 text-sm font-bold text-accent hover:underline hover:underline-offset-[0.25em]"
				onclick={() => (all = !all)}
				aria-expanded={all}
			>
				{all ? m.intelShowLess() : m.intelShowAll({ count: past.list.length })}
			</button>
		{/if}
	</section>
{/if}
