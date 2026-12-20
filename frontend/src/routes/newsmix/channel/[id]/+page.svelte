<script lang="ts">
	import IconInfo from '~icons/lucide/info';
	import IconSend from '~icons/lucide/send';
	import IconPencil from '~icons/lucide/pencil';
	import IconShare from '~icons/lucide/share-2';
	import IconCheck from '~icons/lucide/check';
	import IconLock from '~icons/lucide/lock';
	import IconGlobe from '~icons/lucide/globe';
	import IconLanguages from '~icons/lucide/languages';
	import IconShield from '~icons/lucide/shield';
	import IconCircleCheck from '~icons/lucide/circle-check';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { enhance } from '$app/forms';
	import { RELIABILITY_SCORES, scoreColor } from '#lib/newsmix/reliability.js';
	import { displayName } from '#lib/newsmix/names.js';
	import SeoHead from '#lib/SeoHead.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import ChannelAvatar from '#lib/newsmix/components/ChannelAvatar.svelte';
	import ChannelCard from '#lib/newsmix/components/ChannelCard.svelte';
	import CitationFlow from '#lib/newsmix/components/CitationFlow.svelte';
	import EngagementPanel from '#lib/newsmix/components/EngagementPanel.svelte';
	import FavoriteButton from '#lib/newsmix/components/FavoriteButton.svelte';
	import ChannelProfile from '#lib/newsmix/components/ChannelProfile.svelte';
	import ChannelScores from '#lib/newsmix/components/ChannelScores.svelte';
	import WordCloud from '#lib/newsmix/components/WordCloud.svelte';
	import HistoryStrip from '#lib/newsmix/components/HistoryStrip.svelte';
	import { advertiserScore, osintScore } from '#lib/newsmix/scores.js';
	import OfficialBadge from '#lib/newsmix/components/OfficialBadge.svelte';
	import RankBadges from '#lib/newsmix/components/RankBadges.svelte';
	import type { RankPair } from '#lib/newsmix/compare.js';
	import { full } from '#lib/newsmix/format.js';
	import { regionFlag, regionName } from '#lib/newsmix/regions.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const reliability = $derived(data.reliability);
	const scoreLabel = (value: number) =>
		[
			m.nmReliability1(),
			m.nmReliability2(),
			m.nmReliability3(),
			m.nmReliability4(),
			m.nmReliability5()
		][value - 1];
	const dateLabel = (value: string | number) => {
		if (!value) return '–';
		return new Date(typeof value === 'number' ? value * 1000 : value).toLocaleDateString(locale, {
			day: 'numeric',
			month: 'short',
			year: 'numeric'
		});
	};

	const locale = $derived(localeState.value);
	const channel = $derived(data.channel);

	// A compact identity bar that follows the page once the channel header has
	// scrolled out from under the sticky site header.
	let hero = $state<HTMLElement>();
	let stuck = $state(false);
	$effect(() => {
		const element = hero;
		if (!element || typeof IntersectionObserver === 'undefined') return;
		const observer = new IntersectionObserver(([entry]) => (stuck = !entry.isIntersecting), {
			rootMargin: '-72px 0px 0px 0px'
		});
		observer.observe(element);
		return () => observer.disconnect();
	});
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
	const flag = $derived(regionFlag(channel.region));
	const telegram = $derived(
		channel.username
			? `https://t.me/${channel.username}`
			: channel.invite
				? `https://t.me/+${channel.invite}`
				: (reliability.signals?.inviteLink ?? null)
	);
	const about = $derived(data.note?.paragraphs[0] ?? channel.description ?? m.nmAboutDefault());
	// A readable Latin label when the stored name uses another script.
	const label = $derived(displayName(channel.name, channel.username, channel.language));

	let shared = $state(false);
	async function share() {
		const url = `${location.origin}/newsmix/channel/${channel.username ? `@${channel.username}` : channel.channelId}`;
		try {
			if (navigator.share) {
				await navigator.share({ title: label, url });
				return;
			}
			await navigator.clipboard.writeText(url);
			shared = true;
			setTimeout(() => (shared = false), 2000);
		} catch {
			// Cancelled by the user, or no clipboard access: nothing to report.
		}
	}

	const yesNo = (value: boolean | null) => (value ? m.nmYes() : m.nmNo());
</script>

<SeoHead
	title={m.nmChannelTitle({ name: label })}
	description={about}
	path="/newsmix/channel/{channel.channelId}"
/>

<article class="space-y-3 overflow-x-clip break-words sm:space-y-5">
	{#if page.url.searchParams.has('suggested')}
		<div role="status" class="alert rounded-box alert-success">
			<IconCircleCheck class="size-5" aria-hidden="true" />
			<span class="text-sm">{m.nmEditSubmitted()}</span>
		</div>
	{/if}
	<header class="tg-panel overflow-hidden" bind:this={hero}>
		<div class="nm-hero h-12 sm:h-20" aria-hidden="true"></div>
		<!-- Phones: avatar beside the name, everything left-aligned; wider: centred. -->
		<div
			class="-mt-9 flex flex-col gap-3 px-4 pb-4 sm:-mt-14 sm:items-center sm:px-5 sm:pb-5 sm:text-center"
		>
			<div class="flex items-end gap-3 sm:flex-col sm:items-center">
				<span class="shrink-0 rounded-full ring-4 ring-base-200">
					<ChannelAvatar
						name={label}
						username={channel.username}
						avatarUrl={channel.avatar}
						size="xl"
						priority
						transitionId={channel.channelId}
					/>
				</span>
				<div class="min-w-0 pb-1 sm:pb-0">
					<h1
						class="text-xl leading-tight font-extrabold tracking-tight break-words sm:text-3xl"
						title={label === channel.name ? undefined : channel.name}
					>
						{label}
					</h1>
					{#if channel.username}
						<p class="mt-0.5 truncate text-sm text-base-content/60 sm:text-base">
							@{channel.username}
						</p>
					{/if}
					{#if data.profile.originalTitle}
						<p class="mt-0.5 text-xs break-words text-base-content/50">
							{m.nmOriginalTitle({ title: data.profile.originalTitle })}
						</p>
					{/if}
				</div>
			</div>
			{#if data.profile.official || channel.region || channel.language || !channel.username}
				<div class="flex flex-wrap gap-2 text-sm sm:justify-center">
					{#if data.profile.official}
						<OfficialBadge automated={data.profile.officialAutomated} />
					{/if}
					{#if channel.region}
						<span class="badge max-w-full truncate badge-outline">
							{#if flag}<span aria-hidden="true">{flag}</span>{/if}
							{regionName(channel.region, locale)}
						</span>
					{/if}
					{#if channel.language}
						<a
							href="/newsmix/language/{encodeURIComponent(channel.language)}"
							class="badge max-w-full truncate badge-outline transition-colors hover:border-primary hover:text-primary"
						>
							{channel.language}
						</a>
					{/if}
					{#if !channel.username}
						<span class="badge max-w-full truncate badge-outline">
							<IconLock class="size-3" aria-hidden="true" />{m.nmPrivate()}
						</span>
					{/if}
				</div>
			{/if}
			{#if !channel.username && reliability.signals?.inviteLink}
				<p class="text-xs text-base-content/60 sm:text-center">
					<a
						href={reliability.signals.inviteLink}
						target="_blank"
						rel="noopener noreferrer"
						class="link break-all">{reliability.signals.inviteLink.replace('https://', '')}</a
					>
					{#if reliability.signals.inviteFetchedAt}
						· {m.nmInviteFetched({ date: dateLabel(reliability.signals.inviteFetchedAt) })}
					{/if}
				</p>
			{/if}
			<div class="flex flex-wrap gap-2 sm:mt-1 sm:justify-center">
				{#if telegram}
					<a
						href={telegram}
						target="_blank"
						rel="noopener noreferrer"
						class="btn flex-1 rounded-full btn-md btn-primary sm:flex-none"
					>
						<IconSend class="size-4" aria-hidden="true" />
						{channel.username ? m.nmOpenTelegram() : m.nmJoinChannel()}
					</a>
				{/if}
				<FavoriteButton channelId={channel.channelId} name={label} variant="button" />
				<button
					type="button"
					class="btn rounded-full btn-outline btn-md max-sm:btn-square"
					aria-label={shared ? m.nmLinkCopied() : m.nmShare()}
					title={shared ? m.nmLinkCopied() : m.nmShare()}
					onclick={share}
				>
					{#if shared}
						<IconCheck class="size-4" aria-hidden="true" /><span class="max-sm:sr-only"
							>{m.nmLinkCopied()}</span
						>
					{:else}
						<IconShare class="size-4" aria-hidden="true" /><span class="max-sm:sr-only"
							>{m.nmShare()}</span
						>
					{/if}
				</button>
				<a
					href="/newsmix/channel/{channel.channelId}/edit"
					class="btn rounded-full btn-ghost btn-md max-sm:btn-square"
					title={data.canModerate ? m.nmEdit() : m.nmSuggestEdit()}
				>
					<IconPencil class="size-4" aria-hidden="true" />
					<span class="max-sm:sr-only">{data.canModerate ? m.nmEdit() : m.nmSuggestEdit()}</span>
				</a>
			</div>
			{#if !telegram}
				<p class="text-sm text-base-content/60">{m.nmNotJoinable()}</p>
			{/if}
		</div>
	</header>

	<!-- Avatar, name and handle stay in reach while the page scrolls. -->
	<div class="nm-sticky" class:is-visible={stuck} aria-hidden={!stuck}>
		<div class="mx-auto flex w-full max-w-5xl items-center gap-2.5 px-4 sm:px-6 lg:max-w-6xl">
			<ChannelAvatar
				name={label}
				username={channel.username}
				avatarUrl={channel.avatar}
				size="sm"
			/>
			<span class="min-w-0 flex-1">
				<span class="block truncate text-sm font-extrabold text-[var(--strong)]">{label}</span>
				{#if channel.username}
					<span class="block truncate text-xs text-base-content/60">@{channel.username}</span>
				{/if}
			</span>
		</div>
	</div>

	{#snippet rankBadge(r: RankPair | null)}
		<RankBadges rank={r} language={channel.language} />
	{/snippet}

	<section aria-labelledby="nm-figures">
		<h2 id="nm-figures" class="sr-only">{m.nmFigures()}</h2>
		<dl class="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
			<div class="nm-stat">
				<dt>{m.nmPostsTracked()}</dt>
				<dd>{full(data.stats.posts, locale)} {@render rankBadge(data.ranks.posts)}</dd>
			</div>
			<div class="nm-stat">
				<dt>{m.nmTimesCited()}</dt>
				<dd>{full(data.stats.cited, locale)} {@render rankBadge(data.ranks.cited)}</dd>
			</div>
			<div class="nm-stat">
				<dt>{m.nmTimesCiting()}</dt>
				<dd>{full(data.stats.citing, locale)}</dd>
			</div>
			<div class="nm-stat">
				<dt>{m.nmCitingChannels()}</dt>
				<dd>{full(data.stats.citingChannels, locale)}</dd>
			</div>
			<div class="nm-stat">
				<dt>{m.nmCitedChannels()}</dt>
				<dd>{full(data.stats.citedChannels, locale)}</dd>
			</div>
			{#if data.reach}
				<div class="nm-stat">
					<dt>{m.nmSubscribers()}</dt>
					<dd>
						{#await data.reach}
							<span class="inline-block h-7 w-20 animate-pulse rounded bg-base-300/60"></span>
						{:then reach}
							{reach ? full(reach.subscribers, locale) : '—'}
						{/await}
					</dd>
				</div>
			{:else if reliability.signals?.subscribers != null}
				<div class="nm-stat">
					<dt>{m.nmSubscribers()}</dt>
					<dd>{full(reliability.signals.subscribers, locale)}</dd>
				</div>
			{/if}
		</dl>
	</section>

	<section class="tg-panel p-4 sm:p-5" aria-labelledby="nm-about">
		<h2 id="nm-about" class="nm-section-title">{data.note?.heading ?? m.nmAboutTitle()}</h2>
		{#if data.note}
			{#each data.note.paragraphs as paragraph, i (i)}
				<p class="mt-2 text-sm leading-relaxed text-base-content/75">{paragraph}</p>
			{/each}
			<div class="mt-3 flex flex-wrap gap-2">
				{#each data.note.topics as topic (topic)}
					<span class="badge badge-soft badge-sm badge-primary">{topic}</span>
				{/each}
			</div>
		{:else}
			<p class="mt-2 text-sm leading-relaxed text-base-content/75">{about}</p>
		{/if}
		{#if data.reach}
			{#await data.reach then reach}
				{#if reach}
					<p class="mt-4 border-t border-base-300/60 pt-4 text-sm text-base-content/70">
						{m.nmReachLine({
							rank: reach.rank,
							index: reach.citationIndex,
							channels: full(reach.mentioningChannels, locale),
							mentions: full(reach.mentions, locale),
							forwards: full(reach.forwards, locale)
						})}
						<a href="/newsmix/stats" class="ml-1 link link-primary">
							{m.nmReachMore({ date: reach.asOf })}
						</a>
					</p>
				{/if}
			{/await}
		{/if}
		{#if data.ranks.posts.global || data.ranks.cited.global}
			<p class="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-base-content/50">
				<span class="inline-flex items-center gap-1">
					<IconGlobe class="size-3" aria-hidden="true" />
					{m.nmRankCompare()}
				</span>
				{#if channel.language}
					<span class="inline-flex items-center gap-1">
						<IconLanguages class="size-3" aria-hidden="true" />
						{m.nmRankLanguage({ language: channel.language })}
					</span>
				{/if}
			</p>
		{/if}
		<p class="mt-4 text-xs text-base-content/50">
			{m.nmChannelId()} <span class="font-mono">{channel.channelId}</span>
			· <a class="link" href="/newsmix/compare?a={channel.channelId}">{m.nmCompareOpen()}</a>
		</p>
	</section>

	<ChannelProfile profile={data.profile} />

	<ChannelScores {advertiser} {osint} />

	{#if data.engagement}
		<EngagementPanel
			series={data.engagement.series}
			since={data.engagement.since}
			since24={data.engagement.since24}
			ranks={data.ranks}
			language={channel.language}
		/>
	{/if}

	{#if data.words?.words.length}
		<WordCloud words={data.words.words} posts={data.words.posts} />
	{/if}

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

	{#if data.events.length}
		<section class="tg-panel p-4 sm:p-5" aria-labelledby="nm-events">
			<h2 id="nm-events" class="nm-section-title">{m.nmPostHistory()}</h2>
			<p class="mt-1 text-xs text-base-content/60">{m.nmPostHistoryText()}</p>
			<ul class="mt-3 divide-y divide-base-300/40">
				{#each data.events as event (event.kind + event.messageId + event.at)}
					<li class="flex gap-3 py-2 text-sm">
						<span
							class="mt-0.5 badge shrink-0 badge-xs {event.kind === 'delete'
								? 'badge-error'
								: 'badge-warning'}"
						>
							{event.kind === 'delete' ? m.nmPostDeleted() : m.nmPostEdited()}
						</span>
						<span class="min-w-0 flex-1">
							<span class="text-xs text-base-content/50 tabular-nums">
								#{event.messageId} · {new Date(event.at * 1000).toLocaleString(locale)}
							</span>
							{#if event.text}
								<p class="mt-0.5 line-clamp-3 text-base-content/75">{event.text}</p>
							{/if}
						</span>
					</li>
				{/each}
			</ul>
		</section>
	{/if}

	<section class="tg-panel p-4 sm:p-5" aria-labelledby="nm-citations">
		<h2 id="nm-citations" class="nm-section-title">{m.nmCitationsTitle()}</h2>
		<p class="mt-1 mb-4 text-xs text-base-content/60">{m.nmCitationsText()}</p>
		<CitationFlow
			incoming={data.incoming}
			outgoing={data.outgoing}
			totals={data.stats}
			channel={data.channel}
		/>
		<a href="/newsmix/network" class="mt-4 inline-block link text-sm link-primary">
			{m.nmOpenNetwork()}
		</a>
	</section>

	<section class="tg-panel p-4 sm:p-5" aria-labelledby="nm-reliability">
		<h2 id="nm-reliability" class="nm-section-title">{m.nmReliability()}</h2>
		<div class="mt-3 grid gap-4 sm:grid-cols-2">
			<div>
				<p class="text-xs text-base-content/60">{m.nmReliabilityEditorial()}</p>
				{#if reliability.score}
					<p class="mt-1 flex items-center gap-2 text-lg font-bold">
						<span class="size-3 rounded-full" style:background={scoreColor(reliability.score)}
						></span>
						{reliability.score}/5 · {scoreLabel(reliability.score)}
					</p>
					{#if reliability.note}
						<p class="mt-1 text-sm text-base-content/75">{reliability.note}</p>
					{/if}
					{#if reliability.at}
						<p class="mt-1 text-xs text-base-content/50">
							{m.nmReliabilityAssessed({ date: dateLabel(reliability.at) })}
						</p>
					{/if}
				{:else}
					<p class="mt-1 text-sm text-base-content/70">{m.nmReliabilityNotRated()}</p>
				{/if}
			</div>
			<div>
				<p class="text-xs text-base-content/60">{m.nmSignalsTitle()}</p>
				{#if reliability.signals}
					{const signals = $derived(reliability.signals)}
					<dl class="mt-1 grid grid-cols-2 gap-2 text-sm">
						{#each [{ label: m.nmSignalCorroborated(), hint: m.nmSignalCorroboratedHint(), value: signals.corroborated }, { label: m.nmSignalSourced(), hint: m.nmSignalSourcedHint(), value: signals.sourced }, { label: m.nmSignalOriginal(), hint: m.nmSignalOriginalHint(), value: signals.original }] as item (item.label)}
							{#if item.value != null}
								<div title={item.hint}>
									<dt class="text-xs text-base-content/60">{item.label}</dt>
									<dd class="font-bold tabular-nums">{item.value}%</dd>
								</div>
							{/if}
						{/each}
						{#if signals.postsPerDay != null}
							<div>
								<dt class="text-xs text-base-content/60">{m.nmSignalPostsPerDay()}</dt>
								<dd class="font-bold tabular-nums">
									{signals.postsPerDay.toLocaleString(locale, { maximumFractionDigits: 1 })}
								</dd>
							</div>
						{/if}
					</dl>
					{#if signals.corroborated != null}
						<p class="mt-1 text-xs text-base-content/50">
							{m.nmSignalsBasis({
								posts: full(signals.posts, locale),
								days: signals.windowDays,
								date: dateLabel(signals.computedAt)
							})}
						</p>
					{/if}
					{#if signals.lastPostAt}
						<p class="mt-1 text-xs text-base-content/50">
							{m.nmSignalLastPost({ date: dateLabel(signals.lastPostAt) })}
						</p>
					{/if}
					{#if signals.createdAt}
						<p class="mt-1 text-xs text-base-content/50">
							{m.nmSignalCreated({ date: dateLabel(signals.createdAt) })}
						</p>
					{/if}
				{:else}
					<p class="mt-1 text-sm text-base-content/70">{m.nmSignalsNone()}</p>
				{/if}
			</div>
		</div>
		<p class="mt-4 border-t border-base-300/60 pt-3 text-xs">
			<a
				href="/docs/newsmix#{m.nmEngHowAnchor()}"
				class="inline-flex items-center gap-1 py-1 text-base-content/70 hover:underline"
				><IconInfo class="size-3.5" aria-hidden="true" />{m.nmEngHow()}</a
			>
		</p>
		{#if data.canRate}
			<form
				method="POST"
				action="?/reliability"
				use:enhance
				class="mt-4 flex flex-wrap items-end gap-2 border-t border-base-300/60 pt-4"
			>
				<input type="hidden" name="channelId" value={channel.channelId} />
				<label class="flex flex-col gap-1 text-xs">
					<span class="flex items-center gap-1 text-base-content/60">
						<IconShield class="size-3.5 text-warning" aria-hidden="true" />{m.nmReliabilitySet()}
					</span>
					<select name="score" class="select w-auto select-sm">
						<option value="" selected={!reliability.score}>{m.nmReliabilityUnrated()}</option>
						{#each RELIABILITY_SCORES as value (value)}
							<option {value} selected={reliability.score === value}
								>{value} · {scoreLabel(value)}</option
							>
						{/each}
					</select>
				</label>
				<label class="flex min-w-48 flex-1 flex-col gap-1 text-xs">
					<span class="text-base-content/60">{m.nmReliabilityReason()}</span>
					<input
						name="note"
						maxlength="280"
						class="input w-full input-sm"
						value={reliability.note ?? ''}
					/>
				</label>
				<button class="btn btn-primary btn-sm">{m.nmSave()}</button>
				{#if form?.reliabilitySaved}
					<span role="status" class="text-xs text-success">{m.nmReliabilitySaved()}</span>
				{:else if form?.reliabilityError}
					<span role="alert" class="text-xs text-error">{m.nmReliabilityFailed()}</span>
				{/if}
			</form>
		{/if}
	</section>

	{#if data.admin}
		{const admin = $derived(data.admin)}
		<section class="tg-panel border-warning/40 p-4 sm:p-5" aria-labelledby="nm-admin">
			<h2 id="nm-admin" class="nm-section-title flex items-center gap-1.5">
				<IconShield class="size-4 text-warning" aria-hidden="true" />{m.nmAdminInfo()}
			</h2>
			<dl class="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
				<div>
					<dt class="text-base-content/60">{m.nmRating()}</dt>
					<dd class="font-mono">{admin.rating ?? '—'}</dd>
				</div>
				<div>
					<dt class="text-base-content/60">{m.nmActive()}</dt>
					<dd>{yesNo(admin.isActive)}</dd>
				</div>
				<div>
					<dt class="text-base-content/60">{m.nmSpread()}</dt>
					<dd>{yesNo(admin.isSpread)}</dd>
				</div>
				<div>
					<dt class="text-base-content/60">{m.nmDestination()}</dt>
					<dd>{admin.destinationName ?? '—'}</dd>
				</div>
				<div>
					<dt class="text-base-content/60">{m.nmPostingAccount()}</dt>
					<dd>{admin.accountName ?? '—'}</dd>
				</div>
			</dl>
		</section>
	{/if}

	<section aria-labelledby="nm-similar">
		<h2 id="nm-similar" class="nm-section-title mb-1">{m.nmSimilarTitle()}</h2>
		<p class="mb-3 text-xs text-base-content/60">{m.nmSimilarText()}</p>
		{#if data.similar.length}
			<ul class="tg-panel divide-y divide-base-300/40 overflow-hidden">
				{#each data.similar as item (item.channelId)}
					<ChannelCard channel={item} />
				{/each}
			</ul>
		{:else}
			<p class="tg-panel px-4 py-6 text-center text-sm text-base-content/60">
				{m.nmSimilarEmpty()}
			</p>
		{/if}
	</section>
</article>

<style>
	.nm-sticky {
		position: fixed;
		inset-inline: 0;
		top: var(--site-header, 3.25rem);
		z-index: 40;
		border-bottom: 1px solid var(--line);
		background: var(--bg-glass);
		padding-block: 0.45rem;
		backdrop-filter: blur(12px);
		transform: translateY(-100%);
		opacity: 0;
		pointer-events: none;
		transition:
			transform 200ms ease,
			opacity 200ms ease;
	}
	.nm-sticky.is-visible {
		transform: none;
		opacity: 1;
		pointer-events: auto;
	}
	@media (min-width: 64rem) {
		.nm-sticky {
			padding-left: var(--rail-width);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.nm-sticky {
			transition: none;
		}
	}
	.nm-hero {
		background:
			radial-gradient(
				120% 140% at 20% 0%,
				color-mix(in oklab, var(--color-primary) 35%, transparent),
				transparent 70%
			),
			radial-gradient(
				120% 140% at 90% 10%,
				color-mix(in oklab, var(--color-accent) 25%, transparent),
				transparent 70%
			);
	}
	.nm-section-title {
		font-size: 0.8125rem;
		font-weight: 700;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: color-mix(in oklab, var(--color-base-content) 65%, transparent);
	}
	.nm-stat {
		border-radius: var(--radius-box);
		border: 1px solid color-mix(in oklab, var(--color-base-300) 60%, transparent);
		background: var(--color-base-200);
		padding: 0.625rem 0.875rem;
	}
	.nm-stat dt {
		font-size: 0.75rem;
		color: color-mix(in oklab, var(--color-base-content) 60%, transparent);
	}
	.nm-stat dd {
		margin-top: 0.125rem;
		font-family: ui-monospace, monospace;
		font-size: 1.125rem;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
	}
	@media (min-width: 640px) {
		.nm-stat {
			padding: 0.875rem 1rem;
		}
		.nm-stat dd {
			font-size: 1.375rem;
		}
	}
</style>
