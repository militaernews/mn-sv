<script lang="ts">
	/** What the channel posts, in a few facts: when it was last heard from, how often, since when,
	 *  in which languages and about what. */
	import { onMount, untrack } from 'svelte';
	import IconCopy from '~icons/lucide/copy';
	import IconSparkles from '~icons/lucide/sparkles';
	import { ago, span } from '#lib/convert/time.js';
	import { formatDateUtc } from '#lib/date.js';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { copyText } from '#lib/toast.svelte.js';
	import type { ChannelProfile } from '#lib/newsmix/analysis.js';
	import { full } from '#lib/newsmix/format.js';
	import { languageLabel } from '#lib/newsmix/languages.js';
	import { DEFAULT_QUERY, queryHref } from '#lib/newsmix/query.js';
	import type { SignalRates } from '#lib/newsmix/reliability.js';

	interface Props {
		channelId: number;
		profile: ChannelProfile;
		signals: SignalRates | null;
		/** Topics the editors named, for channels without an analysis. */
		topics?: readonly string[];
		/** The server's clock, so that both sides write the same. */
		now: number;
	}
	let { channelId, profile, signals, topics = [], now }: Props = $props();

	const locale = $derived(localeState.value);
	let clock = $state(untrack(() => now));
	onMount(() => {
		clock = Date.now();
		const timer = setInterval(() => (clock = Date.now()), 60_000);
		return () => clearInterval(timer);
	});

	const percent = $derived((share: number) =>
		new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }).format(share)
	);
	const about = $derived(profile.topics.length ? profile.topics : topics);
	const automated = $derived(profile.languages.length > 0 || profile.topics.length > 0);
</script>

<section
	class="min-w-0 rounded-card border border-line bg-card px-4 py-[1.1rem] md:px-6 md:py-[1.35rem]"
	aria-labelledby="nm-profile"
>
	<h2 id="nm-profile" class="sr-only text-[1.05rem] font-extrabold text-strong">
		{m.nmProfileTitle()}
	</h2>
	<dl
		class="grid grid-cols-[repeat(auto-fit,minmax(min(7.25rem,100%),1fr))] gap-x-4 gap-y-[0.9rem] sm:grid-cols-[repeat(auto-fit,minmax(9.5rem,1fr))] sm:gap-x-6"
	>
		{#if signals?.lastPostAt}
			<div>
				<dt class="text-[0.8rem] text-muted">{m.nmFactLatest()}</dt>
				<dd class="mt-[0.15rem]">
					<b class="block font-extrabold text-strong"
						>{ago(signals.lastPostAt * 1000, clock, locale)}</b
					>
					<small class="text-[0.8rem] text-muted">{formatDateUtc(signals.lastPostAt * 1000)}</small>
				</dd>
			</div>
		{/if}
		{#if signals?.postsPerDay != null}
			<div>
				<dt class="text-[0.8rem] text-muted">{m.nmSignalPostsPerDay()}</dt>
				<dd class="mt-[0.15rem]">
					<b class="block font-extrabold text-strong"
						>{full(Math.round(signals.postsPerDay * 10) / 10, locale)}</b
					>
				</dd>
			</div>
		{/if}
		{#if signals?.createdAt}
			<div>
				<dt class="text-[0.8rem] text-muted">{m.nmFactSince()}</dt>
				<dd class="mt-[0.15rem]">
					<b class="block font-extrabold text-strong">{formatDateUtc(signals.createdAt * 1000)}</b>
					<small class="text-[0.8rem] text-muted"
						>{span(Math.floor(clock / 1000) - signals.createdAt, locale)}</small
					>
				</dd>
			</div>
		{/if}
		{#if profile.languages.length}
			<div>
				<dt class="text-[0.8rem] text-muted">{m.nmPostLanguages()}</dt>
				<dd class="mt-[0.15rem]">
					<span
						class="mt-[0.4rem] flex h-2 gap-[2px] overflow-hidden rounded-full"
						aria-hidden="true"
					>
						{#each profile.languages as language, i (language.code)}
							<i
								class="min-w-[3px] basis-0"
								style:flex-grow={language.share}
								style:background="var(--nm-c{(i % 8) + 1})"
							></i>
						{/each}
					</span>
					<span class="mt-[0.35rem] flex flex-wrap gap-x-[0.8rem] gap-y-[0.1rem] text-[0.85rem]">
						{#each profile.languages as language, i (language.code)}
							<span class="inline-flex items-center gap-[0.35rem]">
								<i
									class="h-[0.6rem] w-[0.6rem] rounded-[0.2rem]"
									style:background="var(--nm-c{(i % 8) + 1})"
									aria-hidden="true"
								></i>
								{languageLabel(language.code, locale)}
								{percent(language.share)}
							</span>
						{/each}
					</span>
				</dd>
			</div>
		{/if}
		<div>
			<dt class="text-[0.8rem] text-muted">{m.nmChannelId()}</dt>
			<dd class="mt-[0.15rem]">
				<button
					type="button"
					class="relative inline-flex items-center gap-[0.45rem] font-bold tabular-nums text-strong after:absolute after:inset-x-[-0.6rem] after:inset-y-[-0.65rem] after:content-[''] hover:text-accent"
					title={m.fwdCopy()}
					onclick={() => copyText(String(channelId), m.nmFactCopied(), m.toastCopyFailed())}
				>
					{channelId}<IconCopy class="size-3.5" aria-hidden="true" />
				</button>
			</dd>
		</div>
		{#if about.length}
			<div class="col-span-full sm:col-span-2">
				<dt class="text-[0.8rem] text-muted">{m.nmTopics()}</dt>
				<dd class="mt-[0.35rem] flex flex-wrap gap-[0.4rem]">
					{#each about as topic (topic)}
						<a
							class="relative rounded-full border border-line px-[0.7rem] py-[0.2rem] text-[0.85rem] font-semibold text-strong transition-colors duration-150 ease-[ease] after:absolute after:inset-x-0 after:inset-y-[-0.5rem] after:content-[''] hover:border-accent motion-reduce:transition-none"
							href={queryHref('/newsmix', { ...DEFAULT_QUERY, q: topic, sort: 'relevance' })}
						>
							{topic}
						</a>
					{/each}
				</dd>
			</div>
		{/if}
	</dl>
	{#if automated}
		<p class="mt-[0.9rem] flex max-w-[65ch] items-center gap-[0.4rem] text-[0.8rem] text-muted">
			<IconSparkles class="size-3.5 shrink-0" aria-hidden="true" />{m.nmFactAutomated()}
		</p>
	{/if}
</section>
