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

<header class="relative overflow-clip rounded-[1.25rem] border border-line bg-card @container">
	<div
		class="h-24 [background:radial-gradient(120%_160%_at_12%_0%,color-mix(in_oklab,var(--accent)_34%,transparent),transparent_70%),radial-gradient(110%_150%_at_90%_0%,color-mix(in_oklab,var(--nm-c3)_26%,transparent),transparent_70%)] @min-[40rem]:h-[7.5rem]"
		aria-hidden="true"
	>
		{#if ground}
			{#key channel.channelId}
				<svg
					class="block h-full w-full motion-safe:animate-[nm-head-uncover_900ms_ease-out]"
					viewBox="0 0 300 100"
					preserveAspectRatio="none"
				>
					<path class="[fill:color-mix(in_oklab,var(--accent)_22%,transparent)]" d={ground.area} />
					<polyline
						class="fill-none [stroke:color-mix(in_oklab,var(--accent)_55%,transparent)] [stroke-width:1.5px] [vector-effect:non-scaling-stroke]"
						points={ground.line}
					/>
				</svg>
			{/key}
		{/if}
	</div>
	<div
		class={[
			'relative -mt-11 grid grid-cols-[minmax(0,1fr)] gap-[0.8rem] px-4 pb-[1.1rem] @min-[40rem]:px-6 @min-[40rem]:pb-6',
			medals.length > 0 &&
				'@min-[40rem]:grid-cols-[minmax(0,1fr)_minmax(15rem,19rem)] @min-[40rem]:gap-x-8'
		]}
	>
		<div class="col-start-1 flex min-w-0 items-end gap-[0.9rem]">
			<span class="flex-none rounded-full shadow-[0_0_0_4px_var(--card)]">
				<ChannelAvatar
					{name}
					username={channel.username}
					avatarUrl={channel.avatar}
					size="xl"
					priority
					transitionId={channel.channelId}
				/>
			</span>
			<div class="min-w-0">
				<h1
					class="[overflow-wrap:anywhere] text-[1.4rem] font-extrabold leading-[1.15] text-strong @min-[40rem]:text-[1.9rem]"
					title={name === channel.name ? undefined : channel.name}
				>
					{name}
				</h1>
				{#if channel.username}<p class="[overflow-wrap:anywhere] text-[0.875rem] text-muted">
						@{channel.username}
					</p>{/if}
				{#if profile.originalTitle}
					<p class="[overflow-wrap:anywhere] text-[0.8rem] text-muted">
						{m.nmOriginalTitle({ title: profile.originalTitle })}
					</p>
				{/if}
			</div>
		</div>

		<ul class="col-start-1 flex flex-wrap items-center gap-[0.4rem] text-[0.85rem]">
			{#if profile.official}
				<li><OfficialBadge automated={profile.officialAutomated} /></li>
			{/if}
			{#if channel.region}
				<li>
					<a
						class="relative inline-flex items-center gap-[0.4rem] rounded-full border border-line px-3 py-1 font-semibold text-strong transition-colors duration-150 ease-[ease] after:absolute after:inset-x-0 after:inset-y-[-0.45rem] after:content-[''] hover:border-accent motion-reduce:transition-none"
						href={queryHref('/newsmix', { ...DEFAULT_QUERY, region: channel.region })}
					>
						<span aria-hidden="true">{regionFlag(channel.region)}</span>
						{regionName(channel.region, locale)}
					</a>
				</li>
			{/if}
			{#if isCategory(channel.category)}
				{const Icon = $derived(KIND_ICONS[channel.category])}
				<li>
					<a
						class="relative inline-flex items-center gap-[0.4rem] rounded-full border border-line px-3 py-1 font-semibold text-strong transition-colors duration-150 ease-[ease] after:absolute after:inset-x-0 after:inset-y-[-0.45rem] after:content-[''] hover:border-accent motion-reduce:transition-none"
						href={queryHref('/newsmix', { ...DEFAULT_QUERY, kind: channel.category })}
					>
						<Icon class="size-4" aria-hidden="true" />{categoryLabel(channel.category)}
					</a>
				</li>
			{/if}
			{#if channel.language}
				<li>
					<a
						class="relative inline-flex items-center gap-[0.4rem] rounded-full border border-line px-3 py-1 font-semibold text-strong transition-colors duration-150 ease-[ease] after:absolute after:inset-x-0 after:inset-y-[-0.45rem] after:content-[''] hover:border-accent motion-reduce:transition-none"
						href="/newsmix/language/{encodeURIComponent(channel.language)}"
					>
						{languageLabel(channel.language, locale)}
					</a>
				</li>
			{/if}
			{#if !channel.username}
				<li
					class="relative inline-flex items-center gap-[0.4rem] rounded-full border border-dashed border-line px-3 py-1 font-semibold text-muted"
				>
					<IconLock class="size-3.5" aria-hidden="true" />{m.nmPrivate()}
				</li>
			{/if}
			{#if channel.quietSince}
				<li
					class="relative inline-flex items-center gap-[0.4rem] rounded-full border border-dashed border-line px-3 py-1 font-semibold text-muted"
				>
					{m.nmQuietSince({ date: formatDateUtc(channel.quietSince * 1000) })}
				</li>
			{/if}
		</ul>

		<div
			class="col-start-1 max-w-[68ch] text-[0.95rem] leading-[1.55] [overflow-wrap:anywhere] whitespace-pre-line [&_p+p]:mt-[0.6rem]"
		>
			{#each open ? paragraphs : paragraphs.slice(0, 1) as paragraph (paragraph)}
				<p class={long && !open ? 'line-clamp-3' : ''}>{paragraph}</p>
			{/each}
		</div>
		{#if long}
			<button
				type="button"
				class="col-start-1 justify-self-start min-h-[2.75rem] -my-[0.7rem] text-[0.875rem] font-bold text-accent"
				aria-expanded={open}
				onclick={() => (open = !open)}
			>
				{open ? m.intelShowLess() : m.intelShowMore()}
			</button>
		{/if}

		{#if medals.length}
			<ul
				class="grid gap-2 @min-[40rem]:col-start-2 @min-[40rem]:[grid-row:1/span_6] @min-[40rem]:self-end @min-[40rem]:pt-14"
			>
				{#each medals as medal, i (medal.key)}
					{const Icon = $derived(
						medal.place === 1 ? IconTrophy : medal.top === null ? IconMedal : IconTrendingUp
					)}
					<li
						class="motion-safe:animate-[nm-head-arrive_320ms_calc(120ms_+_var(--i)*70ms)_ease-out_backwards]"
						style:--i={i}
					>
						<a
							class="grid min-h-[3.25rem] grid-cols-[auto_minmax(0,1fr)] items-center gap-[0.7rem] rounded-[0.9rem] border border-line py-[0.45rem] pr-[0.8rem] pl-2 transition-[border-color,transform] duration-150 ease-[ease] hover:[transform:translateY(-1px)] hover:border-accent motion-reduce:transition-none motion-reduce:hover:[transform:none]"
							href="#standing"
							onclick={() => onmedal(medal)}
						>
							<span
								class="grid size-[2.4rem] place-items-center rounded-full bg-accent-soft text-accent"
								><Icon class="size-5" aria-hidden="true" /></span
							>
							<span>
								<b class="block text-[0.9rem] leading-[1.25] text-strong">
									{medal.top === null
										? m.nmStandPlace({ place: medal.place })
										: m.nmRankTop({ percent: medal.top })}
									· {versusLabel(medal.key)}
								</b>
								<small class="text-[0.8rem] text-muted">{among(medal.scope, medal.of)}</small>
							</span>
						</a>
					</li>
				{/each}
			</ul>
		{/if}

		<div class="col-start-1 grid gap-2 @min-[40rem]:flex @min-[40rem]:flex-wrap">
			{#if telegram}
				<a
					class="btn btn-primary h-auto min-h-11 flex-none rounded-full border-transparent px-4 text-sm font-bold shadow-none transition-colors active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
					href={telegram}
					target="_blank"
					rel="noopener noreferrer"
				>
					<IconSend class="size-4" aria-hidden="true" />
					{channel.username ? m.nmOpenTelegram() : m.nmJoinChannel()}
				</a>
			{/if}
			<div
				class="grid grid-cols-2 gap-2 [&_.btn]:gap-[0.35rem] [&_.btn]:px-[0.35rem] [&_.btn]:text-[0.8rem] [&_.btn>span]:max-w-full [&_.btn>span]:overflow-hidden [&_.btn>span]:text-ellipsis [&_.btn>span]:whitespace-nowrap @min-[40rem]:flex @min-[40rem]:flex-wrap @min-[40rem]:[&_.btn]:gap-[0.45rem] @min-[40rem]:[&_.btn]:px-[1.05rem] @min-[40rem]:[&_.btn]:text-[0.875rem]"
			>
				<FavoriteButton channelId={channel.channelId} {name} variant="pill" />
				<a
					class="btn h-auto min-h-11 flex-none rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent aria-pressed:border-accent aria-pressed:bg-accent-soft active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
					href="/newsmix/compare?a={channel.channelId}"
				>
					<IconScale class="size-4" aria-hidden="true" /><span>{m.nmCompareOpen()}</span>
				</a>
				<button
					type="button"
					class="btn h-auto min-h-11 flex-none rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent aria-pressed:border-accent aria-pressed:bg-accent-soft active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
					onclick={share}
				>
					<IconShare class="size-4" aria-hidden="true" /><span>{m.nmShare()}</span>
				</button>
				<a
					class="btn h-auto min-h-11 flex-none rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent aria-pressed:border-accent aria-pressed:bg-accent-soft active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
					href="/newsmix/channel/{channel.channelId}/edit"
					title={canModerate ? undefined : m.nmSuggestEdit()}
				>
					<IconPencil class="size-4" aria-hidden="true" /><span>{m.nmEdit()}</span>
				</a>
			</div>
		</div>
		{#if !telegram}
			<p class="col-start-1 [overflow-wrap:anywhere] text-[0.875rem] text-muted">
				{m.nmNotJoinable()}
			</p>
		{:else if !channel.username && invite?.at}
			<p class="col-start-1 [overflow-wrap:anywhere] text-[0.875rem] text-muted">
				{m.nmInviteFetched({ date: formatDateUtc(invite.at * 1000) })}
			</p>
		{/if}
	</div>
</header>

<style>
	@keyframes -global-nm-head-uncover {
		from {
			clip-path: inset(0 100% 0 0);
		}
		to {
			clip-path: inset(0);
		}
	}
	@keyframes -global-nm-head-arrive {
		from {
			opacity: 0;
			transform: translateY(8px);
		}
	}
</style>
