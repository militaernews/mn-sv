<script lang="ts">
	/** The two sides of a comparison: a searchable list for each, and a button that swaps them.
	 *  Each side keeps its colour on the whole page. */
	import IconSwap from '~icons/lucide/arrow-left-right';
	import SearchSelect from '#lib/SearchSelect.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { displayName } from '#lib/newsmix/names.js';
	import { regionFlag } from '#lib/newsmix/regions.js';

	export interface Choice {
		channelId: number;
		name: string;
		username: string | null;
		language: string | null;
		region: string | null;
	}
	interface Props {
		choices: readonly Choice[];
		/** Channel ids, empty for a side nobody picked. */
		a: string;
		b: string;
		onpick: (a: string, b: string) => void;
	}
	let { choices, a, b, onpick }: Props = $props();

	const options = $derived(
		choices.map((channel) => ({
			value: String(channel.channelId),
			label: displayName(channel.name, channel.username, channel.language),
			icon: regionFlag(channel.region) ?? undefined,
			hint: channel.username ? `@${channel.username}` : undefined,
			keywords: `${channel.name} ${channel.username ?? ''}`
		}))
	);
	/** What the other side shows cannot be picked again. */
	const without = (taken: string) =>
		options.map((option) => (option.value === taken ? { ...option, disabled: true } : option));
	const forA = $derived(without(b));
	const forB = $derived(without(a));
</script>

{#snippet field(side: 'a' | 'b', n: number)}
	<div class="col-start-1 min-w-0 sm:col-auto">
		<label
			class="mb-[0.3rem] flex items-center gap-[0.45rem] text-[0.8rem] font-bold text-muted"
			for="nm-versus-{side}"
		>
			<span
				class={[
					'size-[0.7rem] rounded-full',
					side === 'a' ? 'bg-[var(--nm-c1)]' : 'bg-[var(--nm-c2)]'
				]}
				aria-hidden="true"
			></span>{m.nmComparePick({ n: String(n) })}
		</label>
		<SearchSelect
			id="nm-versus-{side}"
			label={m.nmComparePick({ n: String(n) })}
			options={side === 'a' ? forA : forB}
			bind:value={
				() => (side === 'a' ? a : b),
				(value) => (side === 'a' ? onpick(value ?? '', b) : onpick(a, value ?? ''))
			}
		/>
	</div>
{/snippet}

<div
	class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-[0.6rem] sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:items-end"
>
	{@render field('a', 1)}
	<button
		type="button"
		class="col-start-2 col-end-3 row-start-1 row-end-3 mt-[1.4rem] grid size-11 place-items-center rounded-full border border-line bg-card text-strong [transition:transform_200ms_ease,border-color_150ms_ease] hover:border-accent motion-safe:active:[transform:rotate(180deg)] disabled:pointer-events-none disabled:opacity-45 motion-reduce:transition-none sm:col-auto sm:row-auto sm:mt-0"
		aria-label={m.nmCompareSwap()}
		title={m.nmCompareSwap()}
		disabled={!a && !b}
		onclick={() => onpick(b, a)}
	>
		<IconSwap class="size-4 [transform:rotate(90deg)] sm:[transform:none]" aria-hidden="true" />
	</button>
	{@render field('b', 2)}
</div>
