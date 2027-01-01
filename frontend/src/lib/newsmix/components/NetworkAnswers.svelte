<script lang="ts">
	/** Questions to the network. The open one has its answer as a sentence and as a ranking whose
	 *  numbers are on the map; the others wait below. */
	import IconChevronLeft from '~icons/lucide/chevron-left';
	import IconChevronRight from '~icons/lucide/chevron-right';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { full } from '#lib/newsmix/format.js';
	import type { Answer, QuestionId } from '#lib/newsmix/networkQuestions.js';
	import type { NetworkState } from '#lib/newsmix/networkState.svelte.js';
	import NetworkRow from './NetworkRow.svelte';

	let { net }: { net: NetworkState } = $props();

	const locale = $derived(localeState.value);
	const n = (value: number) => full(value, locale);
	const percent = $derived(
		new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 })
	);
	/** Everybody a source could be cited by. */
	const total = $derived(n(net.nodes.length - net.hubs.size));

	interface Question {
		title: () => string;
		says: (name: string, answer: Answer) => string;
		/** What the figures at the right count. */
		unit: () => string;
		value: (answer: Answer) => string;
		note: (answer: Answer) => string;
		how: () => string;
	}
	const missing = (id: number) =>
		net.byId.get(id)?.tracked ? m.nmNetNotInFeeds() : m.nmNetUntracked();
	const QUESTIONS: Record<QuestionId, Question> = {
		cited: {
			title: m.nmAskCited,
			says: (name, { value }) => m.nmAskCitedSays({ name, count: n(value), total }),
			unit: m.nmAskUnitCitedBy,
			value: ({ value }) => n(value),
			note: ({ side }) => m.nmAskNoteTimes({ count: n(side) }),
			how: m.nmAskCitedHow
		},
		small: {
			title: m.nmAskSmall,
			says: (name, { value, side }) =>
				m.nmAskSmallSays({ name, count: n(value), total, subscribers: n(side) }),
			unit: m.nmAskUnitCitedBy,
			value: ({ value }) => n(value),
			note: ({ side }) => `${n(side)} ${m.nmFigureSubscribers()}`,
			how: m.nmAskSmallHow
		},
		bridges: {
			title: m.nmAskBridges,
			says: (name, { value }) => m.nmAskBridgesSays({ name, share: percent.format(value / 100) }),
			unit: m.nmAskUnitChains,
			value: ({ value }) => percent.format(value / 100),
			note: ({ side }) => m.nmAskNoteCommunities({ count: n(side) }),
			how: m.nmAskBridgesHow
		},
		relays: {
			title: m.nmAskRelays,
			says: (name, { value }) => m.nmAskRelaysSays({ name, count: n(value) }),
			unit: m.nmAskUnitTimes,
			value: ({ value }) => n(value),
			note: ({ side }) => m.nmAskNoteChannels({ count: n(side) }),
			how: m.nmAskRelaysHow
		},
		feeds: {
			title: m.nmAskFeeds,
			says: (name, { value }) => m.nmAskFeedsSays({ name, count: n(value), total }),
			unit: m.nmAskUnitSources,
			value: ({ value }) => n(value),
			note: ({ side }) => m.nmAskNotePosts({ count: n(side) }),
			how: m.nmAskFeedsHow
		},
		outside: {
			title: m.nmAskOutside,
			says: (name, { value }) => m.nmAskOutsideSays({ name, count: n(value), total }),
			unit: m.nmAskUnitCitedBy,
			value: ({ value }) => n(value),
			note: ({ id }) => missing(id),
			how: m.nmAskOutsideHow
		}
	};

	const question = $derived(QUESTIONS[net.ask]);
	const rows = $derived(net.answers[net.ask]);
	const first = $derived(rows[0]);
	const others = $derived(net.questions.filter((id) => id !== net.ask));

	const turnButton =
		'grid size-11 place-items-center rounded-full text-accent transition-colors hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-1 motion-reduce:transition-none';
</script>

<div class="flow-root p-[0.7rem_0.5rem_0.4rem]" data-lead>
	{#if net.questions.length > 1}
		<div
			class="flex float-right mt-[-0.65rem] mr-[-0.4rem] mb-[-0.35rem] ml-[0.25rem]"
			role="group"
			aria-label={m.nmAskMore()}
		>
			<button
				type="button"
				class={turnButton}
				aria-label={m.nmAskPrevious()}
				title="{m.nmAskPrevious()} (←)"
				onclick={() => net.walk(-1)}
			>
				<IconChevronLeft class="size-5" aria-hidden="true" />
			</button>
			<button
				type="button"
				class="{turnButton} -ml-[0.35rem]"
				aria-label={m.nmAskNext()}
				title="{m.nmAskNext()} (→)"
				onclick={() => net.walk(1)}
			>
				<IconChevronRight class="size-5" aria-hidden="true" />
			</button>
		</div>
	{/if}
	<div aria-live="polite">
		<h2 class="text-[1.05rem] leading-[1.25] font-extrabold text-strong">{question.title()}</h2>
		<p class="mt-[0.2rem] text-sm leading-[1.4] text-ink">
			{first
				? question.says(net.byId.get(first.id)!.name, first)
				: net.filterCount
					? m.nmAskFiltered()
					: m.nmNetNone()}
		</p>
	</div>
</div>

{#if rows.length}
	<p class="pr-[2.2rem] pt-2 pb-0 pl-2 text-right text-xs text-muted">{question.unit()}</p>
	{#key net.ask}
		<ol>
			{#each rows as answer, i (answer.id)}
				<NetworkRow
					{net}
					node={net.byId.get(answer.id)!}
					place={i + 1}
					value={question.value(answer)}
					note={question.note(answer)}
					share={answer.value / rows[0].value}
				/>
			{/each}
		</ol>
	{/key}
	<p class="px-2 pt-2 text-[0.78rem] leading-[1.45] text-muted">{question.how()}</p>
{/if}

{#if others.length}
	<h3 class="px-2 pt-[1.1rem] pb-[0.3rem] text-[0.8rem] font-bold text-muted">{m.nmAskMore()}</h3>
	<ul>
		{#each others as id (id)}
			<li>
				<button
					type="button"
					class="flex min-h-11 w-full items-center gap-2 rounded-[0.7rem] px-2 py-[0.4rem] text-left text-[0.9rem] font-semibold text-accent transition-colors hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-[-2px] motion-reduce:transition-none"
					onclick={() => net.question(id)}
				>
					<span class="min-w-0 flex-1">{QUESTIONS[id].title()}</span>
					<IconChevronRight class="size-4 shrink-0" aria-hidden="true" />
				</button>
			</li>
		{/each}
	</ul>
{/if}
<p class="px-2 pt-2 text-[0.78rem] leading-[1.45] text-muted">{m.nmNetHint()}</p>
