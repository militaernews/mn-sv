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

<section class="mn-panel nm-panel" aria-labelledby="nm-profile">
	<h2 id="nm-profile" class="sr-only">{m.nmProfileTitle()}</h2>
	<dl>
		{#if signals?.lastPostAt}
			<div>
				<dt>{m.nmFactLatest()}</dt>
				<dd>
					<b>{ago(signals.lastPostAt * 1000, clock, locale)}</b>
					<small>{formatDateUtc(signals.lastPostAt * 1000)}</small>
				</dd>
			</div>
		{/if}
		{#if signals?.postsPerDay != null}
			<div>
				<dt>{m.nmSignalPostsPerDay()}</dt>
				<dd><b>{full(Math.round(signals.postsPerDay * 10) / 10, locale)}</b></dd>
			</div>
		{/if}
		{#if signals?.createdAt}
			<div>
				<dt>{m.nmFactSince()}</dt>
				<dd>
					<b>{formatDateUtc(signals.createdAt * 1000)}</b>
					<small>{span(Math.floor(clock / 1000) - signals.createdAt, locale)}</small>
				</dd>
			</div>
		{/if}
		{#if profile.languages.length}
			<div>
				<dt>{m.nmPostLanguages()}</dt>
				<dd>
					<span class="shares" aria-hidden="true">
						{#each profile.languages as language, i (language.code)}
							<i style:flex-grow={language.share} style:background="var(--nm-c{(i % 8) + 1})"></i>
						{/each}
					</span>
					<span class="spoken">
						{#each profile.languages as language, i (language.code)}
							<span>
								<i style:background="var(--nm-c{(i % 8) + 1})" aria-hidden="true"></i>
								{languageLabel(language.code, locale)}
								{percent(language.share)}
							</span>
						{/each}
					</span>
				</dd>
			</div>
		{/if}
		<div>
			<dt>{m.nmChannelId()}</dt>
			<dd>
				<button
					type="button"
					class="number"
					title={m.fwdCopy()}
					onclick={() => copyText(String(channelId), m.nmFactCopied(), m.toastCopyFailed())}
				>
					{channelId}<IconCopy class="size-3.5" aria-hidden="true" />
				</button>
			</dd>
		</div>
		{#if about.length}
			<div class="wide">
				<dt>{m.nmTopics()}</dt>
				<dd class="topics">
					{#each about as topic (topic)}
						<a href={queryHref('/newsmix', { ...DEFAULT_QUERY, q: topic, sort: 'relevance' })}>
							{topic}
						</a>
					{/each}
				</dd>
			</div>
		{/if}
	</dl>
	{#if automated}
		<p class="nm-panel-note machine">
			<IconSparkles class="size-3.5" aria-hidden="true" />{m.nmFactAutomated()}
		</p>
	{/if}
</section>

<style>
	dl {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(7.25rem, 100%), 1fr));
		gap: 0.9rem 1rem;
	}
	dt {
		font-size: 0.8rem;
		color: var(--muted);
	}
	dd {
		margin-top: 0.15rem;
	}
	b {
		display: block;
		font-weight: 800;
		color: var(--strong);
	}
	small {
		font-size: 0.8rem;
		color: var(--muted);
	}
	.number {
		position: relative;
		display: inline-flex;
		align-items: center;
		gap: 0.45rem;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
		color: var(--strong);
	}
	.number::after {
		content: '';
		position: absolute;
		inset: -0.65rem -0.6rem;
	}
	.number:hover {
		color: var(--accent);
	}
	.shares {
		display: flex;
		height: 0.5rem;
		gap: 2px;
		margin-top: 0.4rem;
		overflow: hidden;
		border-radius: 999px;
	}
	.shares i {
		min-width: 3px;
		flex-basis: 0;
	}
	.spoken {
		display: flex;
		flex-wrap: wrap;
		gap: 0.1rem 0.8rem;
		margin-top: 0.35rem;
		font-size: 0.85rem;
	}
	.spoken span {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
	}
	.spoken i {
		width: 0.6rem;
		height: 0.6rem;
		border-radius: 0.2rem;
	}
	.topics {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
		margin-top: 0.35rem;
	}
	.topics a {
		position: relative;
		border: 1px solid var(--line);
		border-radius: 999px;
		padding: 0.2rem 0.7rem;
		font-size: 0.85rem;
		font-weight: 600;
		color: var(--strong);
		transition: border-color 150ms ease;
	}
	/* 44 px for a thumb. */
	.topics a::after {
		content: '';
		position: absolute;
		inset: -0.5rem 0;
	}
	.topics a:hover {
		border-color: var(--accent);
	}
	.machine {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		margin-top: 0.9rem;
		font-size: 0.8rem;
	}
	.machine :global(svg) {
		flex: none;
	}
	.wide {
		grid-column: 1 / -1;
	}
	@media (width >= 40rem) {
		dl {
			grid-template-columns: repeat(auto-fit, minmax(9.5rem, 1fr));
			column-gap: 1.5rem;
		}
		.wide {
			grid-column: span 2;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.topics a {
			transition: none;
		}
	}
</style>
