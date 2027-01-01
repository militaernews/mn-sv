<script lang="ts">
	import IconCheck from '~icons/lucide/circle-check';
	import IconShield from '~icons/lucide/shield';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import SeoHead from '#lib/SeoHead.svelte';
	import { following } from '#lib/following.js';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import ChannelAvatar from '#lib/newsmix/components/ChannelAvatar.svelte';
	import ChannelHead from '#lib/newsmix/components/ChannelHead.svelte';
	import ChannelProfile from '#lib/newsmix/components/ChannelProfile.svelte';
	import ChannelRows from '#lib/newsmix/components/ChannelRows.svelte';
	import ChannelScores from '#lib/newsmix/components/ChannelScores.svelte';
	import ChannelStanding from '#lib/newsmix/components/ChannelStanding.svelte';
	import CitationFlow from '#lib/newsmix/components/CitationFlow.svelte';
	import EngagementPanel from '#lib/newsmix/components/EngagementPanel.svelte';
	import HistoryStrip from '#lib/newsmix/components/HistoryStrip.svelte';
	import PairSwitch from '#lib/newsmix/components/PairSwitch.svelte';
	import PostEvents from '#lib/newsmix/components/PostEvents.svelte';
	import ReliabilityPanel from '#lib/newsmix/components/ReliabilityPanel.svelte';
	import SectionBar from '#lib/newsmix/components/SectionBar.svelte';
	import WordCloud from '#lib/newsmix/components/WordCloud.svelte';
	import { full } from '#lib/newsmix/format.js';
	import { displayName } from '#lib/newsmix/names.js';
	import { advertiserScore, osintScore } from '#lib/newsmix/scores.js';
	import { highlights, type Scope, type StandingKey } from '#lib/newsmix/standing.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const locale = $derived(localeState.value);
	const channel = $derived(data.channel);
	const signals = $derived(data.reliability.signals);
	// A readable Latin label when the stored name uses another script.
	const name = $derived(displayName(channel.name, channel.username, channel.language));

	const medals = $derived(highlights(data.standings));
	// Kept while going from one channel to the next, so a figure can be followed along the ranks.
	let figure = $state<StandingKey>('cited');
	let scope = $state<Scope>('all');

	// The month's current engagement figures feed the advertiser score.
	const month = $derived(data.engagement?.summary.month.current ?? null);
	const advertiser = $derived(
		advertiserScore({
			err: month?.err,
			err24: month?.err24,
			er: month?.er,
			posts: data.stats.posts
		})
	);
	const osint = $derived(
		osintScore({
			reliability: data.reliability.score,
			factuality: data.profile.factuality?.score,
			official: data.profile.official,
			cited: data.stats.incoming,
			citing: data.stats.outgoing,
			citingChannels: data.stats.citingChannels,
			languages: data.profile.languages.length,
			topics: data.profile.topics.length,
			posts: data.stats.posts
		})
	);

	const ranked = $derived(data.standings.all.length > 0);
	const parts = $derived(
		[
			ranked && { id: 'standing', label: m.nmStandTitle() },
			data.engagement && { id: 'reach', label: m.nmEngTitle() },
			{ id: 'posts', label: m.nmPosts() },
			{ id: 'citations', label: m.nmCitationsTitle() },
			{ id: 'reliability', label: m.nmReliability() },
			data.admin && { id: 'admin', label: m.nmAdminInfo() },
			{ id: 'similar', label: m.nmSimilarTitle() }
		].filter((part) => !!part)
	);
	let active = $state('');

	/** The bar takes over the name once the head has gone. */
	let head = $state<HTMLElement>();
	let away = $state(false);
	$effect(() => {
		if (!head) return;
		const observer = new IntersectionObserver(([entry]) => (away = !entry.isIntersecting), {
			rootMargin: '-90px 0px 0px 0px'
		});
		observer.observe(head);
		return () => observer.disconnect();
	});

	const yesNo = (value: boolean | null) => (value ? m.nmYes() : m.nmNo());
</script>

<SeoHead
	title={m.nmChannelTitle({ name })}
	description={data.note?.paragraphs[0] ?? channel.description ?? m.nmAboutDefault()}
	path="/newsmix/channel/{channel.channelId}"
/>

{#key channel.channelId}
	<article {@attach following((id) => (active = id), '[data-part]')}>
		{#if page.url.searchParams.has('suggested')}
			<p role="status" class="thanks">
				<IconCheck class="size-5 shrink-0" aria-hidden="true" />{m.nmEditSubmitted()}
			</p>
		{/if}
		<div bind:this={head}>
			<ChannelHead
				{channel}
				{name}
				profile={data.profile}
				note={data.note}
				invite={signals?.inviteLink
					? { link: signals.inviteLink, at: signals.inviteFetchedAt }
					: null}
				{medals}
				history={data.history}
				canModerate={data.canModerate}
				onmedal={(medal) => {
					figure = medal.key;
					scope = medal.scope;
				}}
			/>
		</div>

		<SectionBar {parts} {active} {away}>
			{#snippet who()}
				<span class="me">
					<ChannelAvatar {name} username={channel.username} avatarUrl={channel.avatar} size="xs" />
					<b>{name}</b>
				</span>
			{/snippet}
		</SectionBar>

		<div id="standing" data-part={ranked || undefined}>
			{#if ranked}
				<ChannelStanding {channel} standings={data.standings} bind:figure bind:scope />
			{/if}
			<ChannelProfile
				profile={data.profile}
				{signals}
				topics={data.note?.topics}
				channelId={channel.channelId}
				now={data.now}
			/>
			{#if data.reach}
				{#await data.reach then reach}
					{#if reach}
						<p class="mn-panel nm-panel">
							{m.nmReachLine({
								rank: reach.rank,
								index: reach.citationIndex,
								channels: full(reach.mentioningChannels, locale),
								mentions: full(reach.mentions, locale),
								forwards: full(reach.forwards, locale)
							})}
							<a class="away-link" href="/newsmix/stats">{m.nmReachMore({ date: reach.asOf })}</a>
						</p>
					{/if}
				{/await}
			{/if}
		</div>

		{#if data.engagement}
			<div id="reach" data-part>
				<EngagementPanel
					series={data.engagement.series}
					since={data.engagement.since}
					since24={data.engagement.since24}
					typical={data.typical}
				/>
			</div>
		{/if}

		<div id="posts" data-part>
			{#if data.history}
				<HistoryStrip
					months={data.history}
					range={data.historyRange}
					onrange={(range) => {
						const params = new URLSearchParams(page.url.search);
						params.set('history', range);
						void goto(`?${params}`, { replace: true, reset: false });
					}}
				/>
			{/if}
			{#if data.words?.words.length}
				<WordCloud words={data.words.words} posts={data.words.posts} />
			{/if}
			{#if data.events.length}
				<PostEvents events={data.events} username={channel.username} />
			{/if}
		</div>

		<div id="citations" data-part>
			<CitationFlow
				{channel}
				{name}
				incoming={data.incoming}
				outgoing={data.outgoing}
				totals={data.stats}
			/>
		</div>

		<div id="reliability" data-part>
			<ReliabilityPanel
				channelId={channel.channelId}
				reliability={data.reliability}
				factuality={data.profile.factuality}
				typical={data.typical}
				canRate={data.canRate}
				{form}
			/>
			<ChannelScores {advertiser} {osint} />
		</div>

		{#if data.admin}
			{const admin = $derived(data.admin)}
			<div id="admin" data-part>
				<section class="mn-panel nm-panel" aria-labelledby="nm-admin">
					<h2 id="nm-admin">
						<IconShield class="inline size-4 align-[-0.1em]" aria-hidden="true" />
						{m.nmAdminInfo()}
					</h2>
					<dl class="inside">
						<div>
							<dt>{m.nmRating()}</dt>
							<dd>{admin.rating ?? '–'}</dd>
						</div>
						<div>
							<dt>{m.nmActive()}</dt>
							<dd>{yesNo(admin.isActive)}</dd>
						</div>
						<div>
							<dt>{m.nmSpread()}</dt>
							<dd>{yesNo(admin.isSpread)}</dd>
						</div>
						<div>
							<dt>{m.nmDestination()}</dt>
							<dd>{admin.destinationName ?? '–'}</dd>
						</div>
						<div>
							<dt>{m.nmPostingAccount()}</dt>
							<dd>{admin.accountName ?? '–'}</dd>
						</div>
					</dl>
				</section>
			</div>
		{/if}

		<section id="similar" data-part aria-labelledby="nm-similar">
			<div class="nm-panel-head">
				<h2 id="nm-similar">{m.nmSimilarTitle()}</h2>
				{#if data.similar.length > 1}<PairSwitch />{/if}
			</div>
			<p class="nm-panel-note">{m.nmSimilarText()}</p>
			{#if data.similar.length}
				<ChannelRows channels={data.similar} />
			{:else}
				<p class="mn-panel nm-panel">{m.nmSimilarEmpty()}</p>
			{/if}
		</section>
	</article>
{/key}

<style>
	article {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1rem;
	}
	[data-part],
	#standing {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1rem;
		/* Below the site's header and the bar with the parts. */
		scroll-margin-top: calc(var(--sticky-top) + 3.4rem);
	}
	#similar {
		gap: 0.4rem;
	}
	.thanks {
		display: flex;
		align-items: center;
		gap: 0.7rem;
		border: 1px solid color-mix(in oklab, var(--color-success) 45%, var(--line));
		border-radius: 1rem;
		background: color-mix(in oklab, var(--color-success) 10%, var(--card));
		padding: 0.8rem 1rem;
		font-size: 0.925rem;
	}
	.me {
		display: flex;
		align-items: center;
		gap: 0.6rem;
	}
	.me b {
		max-width: 11rem;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-size: 0.9rem;
		color: var(--strong);
	}
	.away-link {
		font-weight: 700;
		color: var(--accent);
	}
	.inside {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr));
		gap: 0.9rem 1.5rem;
		margin-top: 0.8rem;
	}
	.inside dt {
		font-size: 0.8rem;
		color: var(--muted);
	}
	.inside dd {
		overflow-wrap: anywhere;
		font-weight: 700;
		color: var(--strong);
	}
	/* On a phone the bar keeps its room for the parts. */
	@media (width < 48rem) {
		.me b {
			display: none;
		}
	}
</style>
