<script lang="ts">
	/** Who the channel is, what is special about it and what one can do with it. The ground
	 *  behind the name is drawn from the channel's own posts, month by month. */
	import { untrack } from 'svelte';
	import IconLock from '~icons/lucide/lock';
	import IconMedal from '~icons/lucide/medal';
	import IconPencil from '~icons/lucide/pencil';
	import IconScale from '~icons/lucide/scale';
	import IconSend from '~icons/lucide/send';
	import IconShare from '~icons/lucide/share-2';
	import IconTrendingUp from '~icons/lucide/trending-up';
	import IconTrophy from '~icons/lucide/trophy';
	import { formatDateUtc } from '#lib/date.js';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { copyText } from '#lib/toast.svelte.js';
	import { categoryLabel, isCategory, type ChannelProfile } from '#lib/newsmix/analysis.js';
	import type { ChannelNote } from '#lib/newsmix/channelNotes.js';
	import { full } from '#lib/newsmix/format.js';
	import { KIND_ICONS } from '#lib/newsmix/kinds.js';
	import { languageLabel } from '#lib/newsmix/languages.js';
	import { DEFAULT_QUERY, queryHref } from '#lib/newsmix/query.js';
	import { regionFlag, regionName } from '#lib/newsmix/regions.js';
	import type { Highlight, Scope } from '#lib/newsmix/standing.js';
	import type { ChannelSummary, HistoryMonth } from '#lib/newsmix/types.js';
	import { versusLabel } from '#lib/newsmix/versusFigures.js';
	import ChannelAvatar from './ChannelAvatar.svelte';
	import FavoriteButton from './FavoriteButton.svelte';
	import OfficialBadge from './OfficialBadge.svelte';

	interface Props {
		channel: ChannelSummary & { invite: string | null; description: string | null };
		/** The name readers can pronounce; the stored one may use another script. */
		name: string;
		profile: ChannelProfile;
		note: ChannelNote | null;
		/** An invite link of a private channel, found in its posts. */
		invite: { link: string; at: number | null } | null;
		/** Best places, see `highlights`. */
		medals: Highlight[];
		history: HistoryMonth[] | null;
		canModerate: boolean;
		/** A medal was picked: show the place it stands for. */
		onmedal: (medal: Highlight) => void;
	}
	let { channel, name, profile, note, invite, medals, history, canModerate, onmedal }: Props =
		$props();

	const locale = $derived(localeState.value);
	const telegram = $derived(
		channel.username
			? `https://t.me/${channel.username}`
			: channel.invite
				? `https://t.me/+${channel.invite}`
				: (invite?.link ?? null)
	);

	/** Another window of the history further down does not redraw the ground. */
	const ground = $derived.by(() => {
		void channel.channelId;
		const posts = untrack(() => history ?? []).map((row) => row.posts);
		if (posts.length < 4) return null;
		const most = Math.max(1, ...posts);
		const line = posts.map(
			(count, i) =>
				`${((i / (posts.length - 1)) * 300).toFixed(1)},${(100 - (count / most) * 82).toFixed(1)}`
		);
		return { line: line.join(' '), area: `M0,100 L${line.join(' L')} L300,100 Z` };
	});

	const paragraphs = $derived(
		note?.paragraphs ?? [channel.description?.trim() || m.nmAboutDefault()]
	);
	/** Long descriptions start with their first lines. */
	const long = $derived(paragraphs.length > 1 || paragraphs[0].length > 260);
	let open = $state(false);

	const among = $derived((scope: Scope, count: number) => {
		const channels = full(count, locale);
		if (scope === 'all') return m.nmStandOfAll({ count: channels });
		const group =
			scope === 'region'
				? regionName(channel.region, locale)
				: languageLabel(channel.language ?? '', locale);
		return m.nmStandOfGroup({ name: group, count: channels });
	});

	async function share() {
		const url = `${location.origin}/newsmix/channel/${channel.username ? `@${channel.username}` : channel.channelId}`;
		if (!navigator.share) return void copyText(url, m.nmLinkCopied(), m.toastCopyFailed());
		try {
			await navigator.share({ title: name, url });
		} catch {
			// Closed without sharing.
		}
	}
</script>

<header class="head">
	<div class="ground" aria-hidden="true">
		{#if ground}
			{#key channel.channelId}
				<svg viewBox="0 0 300 100" preserveAspectRatio="none">
					<path d={ground.area} />
					<polyline points={ground.line} />
				</svg>
			{/key}
		{/if}
	</div>
	<div class="inner">
		<div class="who">
			<span class="face">
				<ChannelAvatar
					{name}
					username={channel.username}
					avatarUrl={channel.avatar}
					size="xl"
					priority
					transitionId={channel.channelId}
				/>
			</span>
			<div class="names">
				<h1 title={name === channel.name ? undefined : channel.name}>{name}</h1>
				{#if channel.username}<p class="handle">@{channel.username}</p>{/if}
				{#if profile.originalTitle}
					<p class="original">{m.nmOriginalTitle({ title: profile.originalTitle })}</p>
				{/if}
			</div>
		</div>

		<ul class="tags">
			{#if profile.official}
				<li><OfficialBadge automated={profile.officialAutomated} /></li>
			{/if}
			{#if channel.region}
				<li>
					<a href={queryHref('/newsmix', { ...DEFAULT_QUERY, region: channel.region })}>
						<span aria-hidden="true">{regionFlag(channel.region)}</span>
						{regionName(channel.region, locale)}
					</a>
				</li>
			{/if}
			{#if isCategory(channel.category)}
				{const Icon = $derived(KIND_ICONS[channel.category])}
				<li>
					<a href={queryHref('/newsmix', { ...DEFAULT_QUERY, kind: channel.category })}>
						<Icon class="size-4" aria-hidden="true" />{categoryLabel(channel.category)}
					</a>
				</li>
			{/if}
			{#if channel.language}
				<li>
					<a href="/newsmix/language/{encodeURIComponent(channel.language)}">
						{languageLabel(channel.language, locale)}
					</a>
				</li>
			{/if}
			{#if !channel.username}
				<li class="plain"><IconLock class="size-3.5" aria-hidden="true" />{m.nmPrivate()}</li>
			{/if}
			{#if channel.quietSince}
				<li class="plain quiet">
					{m.nmQuietSince({ date: formatDateUtc(channel.quietSince * 1000) })}
				</li>
			{/if}
		</ul>

		<div class={['about', long && !open && 'is-short']}>
			{#each open ? paragraphs : paragraphs.slice(0, 1) as paragraph (paragraph)}
				<p>{paragraph}</p>
			{/each}
		</div>
		{#if long}
			<button type="button" class="more" aria-expanded={open} onclick={() => (open = !open)}>
				{open ? m.intelShowLess() : m.intelShowMore()}
			</button>
		{/if}

		{#if medals.length}
			<ul class="medals">
				{#each medals as medal, i (medal.key)}
					{const Icon = $derived(
						medal.place === 1 ? IconTrophy : medal.top === null ? IconMedal : IconTrendingUp
					)}
					<li style:--i={i}>
						<a href="#standing" onclick={() => onmedal(medal)}>
							<span class="disc"><Icon class="size-5" aria-hidden="true" /></span>
							<span>
								<b>
									{medal.top === null
										? m.nmStandPlace({ place: medal.place })
										: m.nmRankTop({ percent: medal.top })}
									· {versusLabel(medal.key)}
								</b>
								<small>{among(medal.scope, medal.of)}</small>
							</span>
						</a>
					</li>
				{/each}
			</ul>
		{/if}

		<div class="acts">
			{#if telegram}
				<a class="nm-pill is-strong" href={telegram} target="_blank" rel="noopener noreferrer">
					<IconSend class="size-4" aria-hidden="true" />
					{channel.username ? m.nmOpenTelegram() : m.nmJoinChannel()}
				</a>
			{/if}
			<div class="others">
				<FavoriteButton channelId={channel.channelId} {name} variant="pill" />
				<a class="nm-pill" href="/newsmix/compare?a={channel.channelId}">
					<IconScale class="size-4" aria-hidden="true" /><span>{m.nmCompareOpen()}</span>
				</a>
				<button type="button" class="nm-pill" onclick={share}>
					<IconShare class="size-4" aria-hidden="true" /><span>{m.nmShare()}</span>
				</button>
				<a
					class="nm-pill"
					href="/newsmix/channel/{channel.channelId}/edit"
					title={canModerate ? undefined : m.nmSuggestEdit()}
				>
					<IconPencil class="size-4" aria-hidden="true" /><span>{m.nmEdit()}</span>
				</a>
			</div>
		</div>
		{#if !telegram}
			<p class="small">{m.nmNotJoinable()}</p>
		{:else if !channel.username && invite?.at}
			<p class="small">{m.nmInviteFetched({ date: formatDateUtc(invite.at * 1000) })}</p>
		{/if}
	</div>
</header>

<style>
	.head {
		position: relative;
		container-type: inline-size;
		overflow: clip;
		border: 1px solid var(--line);
		border-radius: 1.25rem;
		background: var(--card);
	}
	.ground {
		height: 6rem;
		background:
			radial-gradient(
				120% 160% at 12% 0%,
				color-mix(in oklab, var(--accent) 34%, transparent),
				transparent 70%
			),
			radial-gradient(
				110% 150% at 90% 0%,
				color-mix(in oklab, var(--nm-c3) 26%, transparent),
				transparent 70%
			);
	}
	.ground svg {
		display: block;
		width: 100%;
		height: 100%;
	}
	.ground path {
		fill: color-mix(in oklab, var(--accent) 22%, transparent);
	}
	.ground polyline {
		fill: none;
		stroke: color-mix(in oklab, var(--accent) 55%, transparent);
		stroke-width: 1.5px;
		vector-effect: non-scaling-stroke;
	}
	.inner {
		position: relative;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.8rem;
		margin-top: -2.75rem;
		padding: 0 1rem 1.1rem;
	}
	.who {
		display: flex;
		min-width: 0;
		align-items: flex-end;
		gap: 0.9rem;
	}
	.face {
		flex: none;
		border-radius: 999px;
		box-shadow: 0 0 0 4px var(--card);
	}
	.names {
		min-width: 0;
	}
	h1 {
		overflow-wrap: anywhere;
		font-size: 1.4rem;
		line-height: 1.15;
		font-weight: 800;
		color: var(--strong);
	}
	.handle,
	.original,
	.small {
		overflow-wrap: anywhere;
		font-size: 0.875rem;
		color: var(--muted);
	}
	.original {
		font-size: 0.8rem;
	}
	.tags {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.4rem;
		font-size: 0.85rem;
	}
	.tags a,
	.plain {
		position: relative;
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		padding: 0.25rem 0.75rem;
		font-weight: 600;
		color: var(--strong);
	}
	.tags a {
		transition: border-color 150ms ease;
	}
	/* 44 px for a thumb. */
	.tags a::after {
		content: '';
		position: absolute;
		inset: -0.45rem 0;
	}
	.tags a:hover {
		border-color: var(--accent);
	}
	.plain {
		border-style: dashed;
		color: var(--muted);
	}
	.about {
		max-width: 68ch;
		font-size: 0.95rem;
		line-height: 1.55;
		overflow-wrap: anywhere;
		white-space: pre-line;
	}
	.about p + p {
		margin-top: 0.6rem;
	}
	.is-short p {
		display: -webkit-box;
		overflow: hidden;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 3;
		line-clamp: 3;
	}
	.more {
		justify-self: start;
		min-height: 2.75rem;
		margin-block: -0.7rem;
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--accent);
	}
	.medals {
		display: grid;
		gap: 0.5rem;
	}
	.medals a {
		display: grid;
		min-height: 3.25rem;
		grid-template-columns: auto minmax(0, 1fr);
		align-items: center;
		gap: 0.7rem;
		border: 1px solid var(--line);
		border-radius: 0.9rem;
		padding: 0.45rem 0.8rem 0.45rem 0.5rem;
		transition:
			border-color 150ms ease,
			transform 150ms ease;
	}
	.medals a:hover {
		border-color: var(--accent);
		transform: translateY(-1px);
	}
	.disc {
		display: grid;
		width: 2.4rem;
		height: 2.4rem;
		place-items: center;
		border-radius: 999px;
		background: var(--accent-soft);
		color: var(--accent);
	}
	.medals b {
		display: block;
		font-size: 0.9rem;
		line-height: 1.25;
		color: var(--strong);
	}
	.medals small {
		font-size: 0.8rem;
		color: var(--muted);
	}
	.acts {
		display: grid;
		gap: 0.5rem;
	}
	/* On a phone the four smaller ones stand two by two, which fits the words of every language. */
	.others {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.5rem;
	}
	.others :global(.nm-pill) {
		gap: 0.35rem;
		padding-inline: 0.35rem;
		font-size: 0.8rem;
	}
	.others :global(.nm-pill > span) {
		max-width: 100%;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	@container (width >= 40rem) {
		.ground {
			height: 7.5rem;
		}
		.inner {
			padding: 0 1.5rem 1.5rem;
		}
		.inner:has(.medals) {
			grid-template-columns: minmax(0, 1fr) minmax(15rem, 19rem);
			column-gap: 2rem;
		}
		.inner > * {
			grid-column: 1;
		}
		h1 {
			font-size: 1.9rem;
		}
		.medals {
			grid-row: 1 / span 6;
			grid-column: 2;
			align-self: end;
			padding-top: 3.5rem;
		}
		.acts,
		.others {
			display: flex;
			flex-wrap: wrap;
		}
		.others :global(.nm-pill) {
			gap: 0.45rem;
			padding-inline: 1.05rem;
			font-size: 0.875rem;
		}
	}
	@media (prefers-reduced-motion: no-preference) {
		.ground svg {
			animation: uncover 900ms ease-out;
		}
		.medals li {
			animation: arrive 320ms calc(120ms + var(--i) * 70ms) ease-out backwards;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.medals a,
		.tags a {
			transition: none;
		}
		.medals a:hover {
			transform: none;
		}
	}
	@keyframes uncover {
		from {
			clip-path: inset(0 100% 0 0);
		}
		to {
			clip-path: inset(0);
		}
	}
	@keyframes arrive {
		from {
			opacity: 0;
			transform: translateY(8px);
		}
	}
</style>
