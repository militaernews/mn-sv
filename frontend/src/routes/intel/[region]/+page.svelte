<script lang="ts">
	/** One country as a situation overview: brief, power index, reports and channels. */
	import IconArrowLeft from '~icons/lucide/arrow-left';
	import IconShare from '~icons/lucide/share-2';
	import IconCheck from '~icons/lucide/check';
	import IconShield from '~icons/lucide/shield';
	import IconInfo from '~icons/lucide/info';
	import SeoHead from '#lib/SeoHead.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { full } from '#lib/newsmix/format.js';
	import { regionFlag, regionName } from '#lib/newsmix/regions.js';
	import { brief, level } from '#lib/intel/brief.js';
	import { powerIndex, type PowerPillar } from '#lib/intel/power.js';
	import ChannelAvatar from '#lib/newsmix/components/ChannelAvatar.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const locale = $derived(localeState.value);

	const row = $derived(data.row);
	const summary = $derived(
		row
			? brief({ sources: row.sources, active: row.active, posts: row.posts, weeks: row.weeks })
			: null
	);
	const LEVELS = { steady: m.intelSteady, mixed: m.intelMixed, thin: m.intelThin } as const;
	const power = $derived(powerIndex(data.region));
	const POWER_PILLARS: { key: PowerPillar; label: () => string }[] = [
		{ key: 'outlays', label: m.intelPowerOutlays },
		{ key: 'forces', label: m.intelPowerForces },
		{ key: 'exports', label: m.intelPowerExports },
		{ key: 'tech', label: m.intelPowerTech },
		{ key: 'economy', label: m.intelPowerEconomy },
		{ key: 'fiscal', label: m.intelPowerFiscal },
		{ key: 'society', label: m.intelPowerSociety },
		{ key: 'press', label: m.intelPowerPress },
		{ key: 'strategy', label: m.intelPowerStrategy }
	];
	const official = $derived(data.sources.filter((source) => source.official));
	const others = $derived(data.sources.filter((source) => !source.official));

	/** The overview card, exported as a picture to share or keep. */
	let shareCard = $state<HTMLElement>();
	let sharing = $state(false);
	let shared = $state<'' | 'done' | 'failed'>('');

	async function shareImage() {
		if (!shareCard || sharing) return;
		sharing = true;
		shared = '';
		try {
			const { default: html2canvas } = await import('html2canvas-pro');
			const canvas = await html2canvas(shareCard, {
				backgroundColor: getComputedStyle(document.body).backgroundColor,
				scale: 2,
				useCORS: true
			});
			const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
			if (!blob) throw new Error('no image');
			const file = new File([blob], `intel-${data.region}.png`, { type: 'image/png' });
			if (navigator.canShare?.({ files: [file] })) {
				await navigator.share({ files: [file], title: regionName(data.region, locale) });
			} else {
				const url = URL.createObjectURL(blob);
				const link = document.createElement('a');
				link.href = url;
				link.download = file.name;
				link.click();
				URL.revokeObjectURL(url);
			}
			shared = 'done';
		} catch {
			shared = 'failed';
		} finally {
			sharing = false;
		}
	}
</script>

<SeoHead
	title="{regionName(data.region, locale)} · Intel"
	description={m.intelLead()}
	path="/intel/{data.region}"
/>

<main class="mx-auto w-full max-w-4xl min-w-0 px-4 pt-10 pb-16 sm:px-6">
	<a class="btn btn-ghost btn-sm min-h-10 rounded-full" href="/intel">
		<IconArrowLeft class="size-4" aria-hidden="true" />
		{m.intelBackToMap()}
	</a>

	<header class="mt-4 flex flex-wrap items-center gap-3">
		<span class="text-4xl" aria-hidden="true">{regionFlag(data.region) ?? '🌐'}</span>
		<div class="min-w-0">
			<h1 class="text-3xl font-extrabold tracking-tight text-[var(--strong)]">
				{regionName(data.region, locale)}
			</h1>
			{#if summary}
				<p class="text-sm text-[var(--muted)]">
					{LEVELS[level(summary.score)]()} · {m.intelStability()}
					{summary.score}
				</p>
			{/if}
		</div>
		<div class="ml-auto flex items-center gap-2">
			<button
				type="button"
				class="btn btn-primary btn-xs rounded-full"
				disabled={sharing}
				aria-busy={sharing}
				onclick={shareImage}
			>
				{#if shared === 'done'}
					<IconCheck class="size-3.5" aria-hidden="true" />
				{:else}
					<IconShare class="size-3.5" aria-hidden="true" />
				{/if}
				{sharing ? m.intelSharing() : m.intelShareImage()}
			</button>
			<a class="btn btn-outline btn-xs rounded-full" href="/docs/intel">{m.intelMethod()}</a>
		</div>
		{#if shared === 'failed'}
			<p class="w-full text-xs font-semibold text-error" role="alert">{m.intelShareFailed()}</p>
		{/if}
	</header>

	{#if row && summary}
		<section
			bind:this={shareCard}
			class="mt-6 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4 sm:p-5"
			aria-labelledby="country-brief"
		>
			<div class="flex items-center gap-4">
				<svg
					viewBox="0 0 40 40"
					class="size-16 shrink-0 -rotate-90"
					role="img"
					aria-label="{m.intelStability()}: {summary.score}"
				>
					<circle
						cx="20"
						cy="20"
						r="16"
						fill="none"
						stroke="currentColor"
						stroke-opacity=".15"
						stroke-width="5"
					/>
					<circle
						cx="20"
						cy="20"
						r="16"
						fill="none"
						stroke="var(--accent)"
						stroke-width="5"
						stroke-linecap="round"
						pathLength="100"
						stroke-dasharray="{summary.score} 100"
					/>
				</svg>
				<div class="min-w-0">
					<h2 id="country-brief" class="text-base font-extrabold text-[var(--strong)]">
						{m.intelStability()}
						{summary.score}
					</h2>
					<p class="mt-0.5 text-sm text-[var(--muted)]">
						{m.intelBriefText({
							sources: full(row.sources, locale),
							active: full(row.active, locale),
							posts: full(row.posts, locale)
						})}
					</p>
					<p class="mt-1 text-xs text-[var(--muted)]">{m.intelStabilityHint()}</p>
				</div>
			</div>
			<div class="mt-3 flex items-end gap-1" aria-hidden="true">
				{#each row.weeks as week, index (index)}
					<span
						class="flex-1 rounded-t bg-[var(--accent)]"
						style="height: {4 +
							Math.round((week / Math.max(1, ...row.weeks)) * 28)}px; opacity: {0.35 + index * 0.2}"
					></span>
				{/each}
			</div>
		</section>

		{#if row.headlines.length}
			<section
				class="mt-3 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4"
				aria-labelledby="country-news"
			>
				<h2 id="country-news" class="text-xs font-bold tracking-wide text-[var(--muted)] uppercase">
					{m.intelBriefNews()}
				</h2>
				<ul class="mt-2 space-y-1.5 text-sm">
					{#each row.headlines as line (line.at + line.text)}
						<li class="leading-snug text-[var(--muted)]">
							<span class="font-semibold text-[var(--strong)]">{line.channel}</span>
							· {line.text}
						</li>
					{/each}
				</ul>
			</section>
		{/if}
	{:else}
		<p
			class="mt-6 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4 text-sm text-[var(--muted)]"
		>
			{m.intelNoFigures()}
		</p>
	{/if}

	{#if data.points}
		<section
			class="mt-3 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4 sm:p-5"
			aria-labelledby="country-topics"
		>
			<h2 id="country-topics" class="text-xs font-bold tracking-wide text-[var(--muted)] uppercase">
				{m.intelTalkingPoints()}
			</h2>
			<div class="mt-3 grid gap-4 sm:grid-cols-2">
				{#each [{ key: 'today', label: m.intelTalkingToday(), window: data.points.today }, { key: 'week', label: m.intelTalkingWeek(), window: data.points.week }] as entry (entry.key)}
					<div class="min-w-0">
						<h3 class="flex items-baseline gap-1.5 text-sm font-bold text-[var(--strong)]">
							{entry.label}
							<span class="text-xs font-normal text-[var(--muted)]">
								{m.intelTalkingPosts({ count: full(entry.window.posts, locale) })}
							</span>
						</h3>
						{#if entry.window.words.length}
							<ul class="mt-2 flex flex-wrap gap-1.5">
								{#each entry.window.words as word (word.word)}
									<li
										class="badge border-[var(--line)] bg-[var(--bg-2)] badge-sm text-[var(--muted)]"
									>
										{word.word}
										<span class="ml-0.5 tabular-nums opacity-70">{word.count}</span>
									</li>
								{/each}
							</ul>
						{:else}
							<p class="mt-1.5 text-xs text-[var(--muted)]">{m.intelTalkingNone()}</p>
						{/if}
					</div>
				{/each}
			</div>
		</section>
	{/if}

	<section
		class="mt-3 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4 sm:p-5"
		aria-labelledby="country-power"
	>
		<div class="flex items-baseline justify-between gap-2">
			<h2 id="country-power" class="text-xs font-bold tracking-wide text-[var(--muted)] uppercase">
				{m.intelPowerTitle()}
			</h2>
			<div class="flex items-center gap-2">
				{#if power}<span class="text-lg font-extrabold text-[var(--strong)] tabular-nums"
						>{power.score.toFixed(1)}</span
					>{/if}
				<a
					href="/docs/intel#{m.intelPowerAnchor()}"
					class="inline-flex items-center gap-1 rounded-full border border-[var(--line)] px-2 py-0.5 text-[11px] font-semibold text-[var(--muted)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
				>
					<IconInfo class="size-3" aria-hidden="true" />
					{m.intelPowerDocs()}
				</a>
			</div>
		</div>
		{#if power}
			<ul class="mt-2 grid gap-1.5 sm:grid-cols-2">
				{#each POWER_PILLARS.filter((pillar) => power.pillars[pillar.key] != null) as pillar (pillar.key)}
					{@const value = power.pillars[pillar.key]!}
					<li class="flex items-center gap-2 text-xs text-[var(--muted)]">
						<span class="w-28 shrink-0 truncate">{pillar.label()}</span>
						<span class="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--bg-2)]">
							<span class="block h-full rounded-full bg-[var(--accent)]" style="width: {value}%"
							></span>
						</span>
						<span class="w-8 text-right tabular-nums">{Math.round(value)}</span>
					</li>
				{/each}
			</ul>
			<p class="mt-2 text-[11px] text-[var(--muted)]">{m.intelPowerHint()}</p>
		{:else}
			<p class="mt-1 text-sm text-[var(--muted)]">{m.intelPowerMissing()}</p>
		{/if}
	</section>

	{#if data.sources.length}
		<section class="mt-3" aria-labelledby="country-channels">
			<h2 id="country-channels" class="text-xl font-extrabold text-[var(--strong)]">
				{m.nmNavChannels()}
				<span class="text-base font-bold text-[var(--muted)] tabular-nums"
					>{data.sources.length}</span
				>
			</h2>

			{#if official.length}
				<h3
					class="mt-3 flex items-center gap-1.5 text-xs font-bold tracking-wide text-[var(--muted)] uppercase"
				>
					<IconShield class="size-3.5 text-[var(--accent)]" aria-hidden="true" />
					{m.intelOfficialChannels()} <span class="tabular-nums">{official.length}</span>
				</h3>
				<ul
					class="mt-2 divide-y divide-[var(--line)] overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--card)]"
				>
					{#each official as source (source.channelId)}
						{@render channelRow(source)}
					{/each}
				</ul>
			{/if}

			{#if others.length}
				<h3 class="mt-4 text-xs font-bold tracking-wide text-[var(--muted)] uppercase">
					{m.intelOtherChannels()} <span class="tabular-nums">{others.length}</span>
				</h3>
				<ul
					class="mt-2 divide-y divide-[var(--line)] overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--card)]"
				>
					{#each others as source (source.channelId)}
						{@render channelRow(source)}
					{/each}
				</ul>
			{/if}
		</section>
	{/if}
</main>

{#snippet channelRow(source: (typeof data.sources)[number])}
	<li>
		<a
			class="flex items-center gap-3 px-3 py-2.5 transition-colors hover:bg-[var(--bg-2)]/60"
			href="/newsmix/channel/{source.channelId}"
		>
			<ChannelAvatar name={source.name} username={source.username} size="sm" />
			<span class="min-w-0 flex-1">
				<span class="flex min-w-0 items-center gap-1.5">
					<span class="truncate text-sm font-semibold text-[var(--strong)]">{source.name}</span>
					{#if source.official}
						<IconShield
							class="size-3.5 shrink-0 text-[var(--accent)]"
							aria-label={m.nmOfficial()}
						/>
					{/if}
				</span>
				<span class="mt-0.5 flex min-w-0 gap-1.5 text-xs text-[var(--muted)]">
					{#if source.username}<span class="truncate">@{source.username}</span>{/if}
					{#if source.category}<span class="shrink-0">· {source.category}</span>{/if}
				</span>
			</span>
		</a>
	</li>
{/snippet}
