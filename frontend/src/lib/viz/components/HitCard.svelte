<script lang="ts">
	/** One result: the whole picture, how it belongs to the search, when and where. */
	import IconSame from '~icons/lucide/fingerprint';
	import IconText from '~icons/lucide/quote';
	import LoadingImage from '#lib/LoadingImage.svelte';
	import { ago } from '#lib/convert/time.js';
	import { formatDate } from '#lib/date.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import { channelName, kindName } from '../names.js';
	import { kindOf, postedAt, type Mode } from '../search.js';
	import { primaryLink, type SearchHit } from '../SearchHit.js';

	interface Props {
		hit: SearchHit;
		mode: Mode;
		now: number;
		/** The oldest post of the picture itself. */
		first: boolean;
		onopen: () => void;
	}
	let { hit, mode, now, first, onopen }: Props = $props();

	const link = $derived(primaryLink(hit));
	const kind = $derived(kindOf(hit.score, mode));
	const at = $derived(postedAt(hit));
</script>

<button
	type="button"
	class={[
		'hit grid h-full w-full content-start rounded-[1.1rem] border bg-card px-[0.4rem] pt-[0.4rem] pb-[0.7rem] text-left transition-[border-color,transform,translate,scale,box-shadow] duration-150 hover:-translate-y-0.5 hover:border-accent hover:shadow-[0_10px_26px_-16px_rgb(0_0_0/0.5)] active:scale-[0.98] motion-reduce:transition-none motion-reduce:hover:translate-y-0 motion-reduce:active:scale-100',
		kind,
		kind === 'alike' ? 'border-line' : 'border-[color-mix(in_srgb,var(--accent)_60%,var(--line))]'
	]}
	onclick={onopen}
>
	<span
		class="look relative block aspect-square overflow-hidden rounded-[0.8rem] bg-page-2 [container-type:inline-size]"
	>
		<LoadingImage src={hit.thumb_url} class="h-full w-full object-contain" block />
		{#if kind !== 'alike' || first}
			<span
				class="kind absolute bottom-[0.4rem] left-[0.4rem] inline-flex max-w-[calc(100%_-_0.8rem)] items-center gap-[0.3rem] rounded-full bg-accent px-[0.6rem] py-[0.2rem] text-[0.72rem] font-bold whitespace-nowrap text-accent-ink"
			>
				{#if kind === 'text'}
					<IconText class="size-3.5 [@container_(width_<_10.5rem)]:hidden" aria-hidden="true" />
				{:else}
					<IconSame class="size-3.5 [@container_(width_<_10.5rem)]:hidden" aria-hidden="true" />
				{/if}
				{first ? m.vizFirst() : kindName(kind, mode)}
			</span>
		{/if}
	</span>
	{#if Number.isNaN(at)}
		<strong class="mt-[0.55rem] truncate px-[0.35rem] text-[0.95rem] text-strong"
			>{m.vizNoDate()}</strong
		>
	{:else}
		<strong class="mt-[0.55rem] truncate px-[0.35rem] text-[0.95rem] text-strong"
			>{ago(at, now, localeState.value)}</strong
		>
		<small class="truncate px-[0.35rem] text-[0.78rem] text-muted">{formatDate(at)}</small>
	{/if}
	<span class="who truncate px-[0.35rem] text-[0.78rem] text-ink">{channelName(link)}</span>
</button>
