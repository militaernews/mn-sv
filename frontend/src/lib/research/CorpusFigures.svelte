<script lang="ts">
	/** How large the record is. The last printed count stands here from the start; the current
	 *  one is asked for when the reader gets close, and replaces it when it arrives. */
	import IconFileText from '~icons/lucide/file-text';
	import IconLoader from '~icons/lucide/loader-circle';
	import IconRotate from '~icons/lucide/rotate-cw';
	import CountUp from '../CountUp.svelte';
	import { formatDate, formatDateTime, formatDateUtc } from '../date.js';
	import { full } from '../newsmix/format.js';
	import { m } from '../paraglide/messages.js';
	import { isCount, PRINTED_COUNT, type CorpusCount } from './corpus.js';
	import { pdfAt } from './places.js';

	let {
		media,
		mediaAt,
		locale
	}: {
		/** Indexed pictures and videos, and when they were counted; 0 when that is unknown. */
		media: number;
		mediaAt: number;
		locale: string;
	} = $props();

	let phase = $state<'printed' | 'counting' | 'counted' | 'failed'>('printed');
	let count = $state.raw<CorpusCount>();

	async function ask() {
		phase = 'counting';
		try {
			const response = await fetch('/api/research/corpus');
			const answer: unknown = response.ok ? await response.json() : null;
			if (!isCount(answer)) throw new Error('No count');
			count = answer;
			phase = 'counted';
		} catch {
			phase = 'failed';
		}
	}

	/** The count can take a while on the server, so it starts just before it is seen. */
	function whenNear(node: HTMLElement) {
		const observer = new IntersectionObserver(
			(entries) => {
				if (!entries.some((entry) => entry.isIntersecting)) return;
				observer.disconnect();
				void ask();
			},
			{ rootMargin: '300px' }
		);
		observer.observe(node);
		return () => observer.disconnect();
	}

	const printedOn = formatDateUtc(PRINTED_COUNT.at);
	const now = $derived(count ?? PRINTED_COUNT);
	const year = (seconds: number) => new Date(seconds * 1000).getUTCFullYear();
	const span = $derived(
		count
			? [
					m.researchCorpusLanguages({ count: full(count.languages, locale) }),
					// The word joiners keep the years on one line.
					...(count.firstPost > 0
						? [`${year(count.firstPost)}\u2060–\u2060${year(count.lastPost)}`]
						: [])
				].join(', ')
			: ''
	);
	const tiles = $derived([
		{
			id: 'channels' as const,
			label: m.researchCorpusChannels(),
			note: m.researchCorpusActive({ count: full(now.active, locale) })
		},
		{ id: 'texts' as const, label: m.researchCorpusTexts(), note: span },
		{
			id: 'readings' as const,
			label: m.researchCorpusReadings(),
			note: m.researchCorpusReadingsNote()
		},
		{
			id: 'citations' as const,
			label: m.researchCorpusCitations(),
			note: m.researchCorpusCitationsNote()
		}
	]);
	const written = (value: number) => full(Math.round(value), locale);
</script>

<div {@attach whenNear}>
	<dl
		class={[
			'grid grid-cols-2 gap-px overflow-hidden rounded-[1.25rem] border border-line bg-line [&>div:last-child:nth-child(odd)]:col-span-full md:[&>div:last-child:nth-child(odd)]:col-auto',
			media > 0 ? 'md:grid-cols-5' : 'md:grid-cols-4'
		]}
	>
		{#each tiles as tile (tile.id)}
			{const grown = $derived(now[tile.id] - PRINTED_COUNT[tile.id])}
			<div class="flex flex-col bg-card px-[1.1rem] py-4">
				<dt class="text-[0.8rem] leading-[1.35] font-bold text-ink">{tile.label}</dt>
				<dd class="flex flex-1 flex-col gap-[0.1rem] text-[0.8rem] leading-[1.4] text-muted">
					<strong
						class="my-[0.2rem] text-[clamp(1.2rem,0.9rem_+_1.6vw,1.6rem)] leading-[1.2] font-extrabold tracking-[-0.02em] text-strong"
						><CountUp value={now[tile.id]} format={written} /></strong
					>
					<span>{tile.note}</span>
					{#if grown > 0}
						<span class="font-bold text-accent">
							{m.researchCountGrowth({ count: full(grown, locale), date: printedOn })}
						</span>
					{/if}
				</dd>
			</div>
		{/each}
		{#if media > 0}
			<div class="flex flex-col bg-card px-[1.1rem] py-4">
				<dt class="text-[0.8rem] leading-[1.35] font-bold text-ink">{m.researchCorpusMedia()}</dt>
				<dd class="flex flex-1 flex-col gap-[0.1rem] text-[0.8rem] leading-[1.4] text-muted">
					<strong
						class="my-[0.2rem] text-[clamp(1.2rem,0.9rem_+_1.6vw,1.6rem)] leading-[1.2] font-extrabold tracking-[-0.02em] text-strong"
						>{written(media)}</strong
					>
					<span>{m.researchCorpusMediaNote()}</span>
					<span>{m.researchAsOf({ date: formatDate(new Date(mediaAt)) })}</span>
				</dd>
			</div>
		{/if}
	</dl>

	<div class="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
		<p class="flex items-center gap-2" role="status">
			{#if phase === 'counting'}
				<IconLoader
					class="size-4 shrink-0 motion-safe:animate-[turn_900ms_linear_infinite]"
					aria-hidden="true"
				/>
				{m.researchCountLoading()}
			{:else if phase === 'counted' && count}
				{m.researchCountNow({ date: formatDateTime(new Date(count.at)) })}
			{:else if phase === 'failed'}
				{m.researchCountFailed({ date: printedOn })}
			{/if}
		</p>
		{#if phase === 'failed'}
			<button
				type="button"
				class="inline-flex min-h-11 items-center gap-[0.45rem] rounded-full border border-line bg-card px-4 font-bold text-strong hover:border-accent"
				onclick={ask}
			>
				<IconRotate class="size-4" aria-hidden="true" />
				{m.errorRetry()}
			</button>
		{/if}
		<a
			class="inline-flex min-h-11 items-center gap-[0.45rem] hover:text-accent hover:underline"
			href={pdfAt(`${PRINTED_COUNT.paper}.pdf`, PRINTED_COUNT.page)}
			target="_blank"
			rel="noopener"
		>
			<IconFileText class="size-4 shrink-0" aria-hidden="true" />
			{m.researchCountPrinted({ date: printedOn })}:
			{m.researchPlacePage({ place: `Table ${PRINTED_COUNT.table}`, page: PRINTED_COUNT.page })}
		</a>
	</div>
</div>

<style>
	@keyframes -global-turn {
		to {
			transform: rotate(1turn);
		}
	}
</style>
