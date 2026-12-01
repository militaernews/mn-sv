<script lang="ts">
	import LoadingImage from '#lib/LoadingImage.svelte';
	import SeoHead from '#lib/SeoHead.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { CHANNELS } from '#lib/projects.js';
	import { REACH } from '#lib/reach.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const s = (key: string) =>
		(m as unknown as Record<string, (() => string) | undefined>)[key]?.() ?? '';
	const lang = $derived(localeState.value);
	// These figures come from the German channel only, not from the whole network.
	const flagship = CHANNELS.find((channel) => channel.username === 'MilitaerNews')!;

	const samples = $derived(data.samples ?? []);
	const growth = $derived(
		samples.length > 1 ? samples[samples.length - 1].subscribers - samples[0].subscribers : 0
	);
	const trend = $derived.by(() => {
		const values = samples.map((sample) => sample.subscribers);
		if (values.length < 2) return '';
		const min = Math.min(...values);
		const max = Math.max(...values);
		return values
			.map((value, index) => {
				const x = (index / (values.length - 1)) * 100;
				const y = 38 - ((value - min) / (max - min || 1)) * 34;
				return `${x.toFixed(1)},${y.toFixed(1)}`;
			})
			.join(' ');
	});
</script>

<SeoHead title={s('statsTitle')} description={s('statsText')} path="/newsmix/stats" />

<header class="tg-panel mb-4 flex items-center justify-between gap-3 px-4 py-3">
	<a href="/" class="text-sm font-semibold text-primary">← MilitärNews</a>
	<strong class="text-lg">{s('statsTitle')}</strong>
</header>

<p class="mb-4 text-sm opacity-70">{s('statsText')}</p>

<div class="tg-panel divide-y divide-base-300/40 overflow-hidden">
	{#each CHANNELS as channel (channel.username)}
		{@const featured = channel.username === flagship.username}
		<div class="tg-row flex-wrap gap-3 {featured ? 'bg-primary/10 ring-1 ring-primary/30' : ''}">
			<LoadingImage
				src="/img/channels/{channel.username}.webp"
				alt=""
				width="40"
				height="40"
				loading="lazy"
				class="size-10 shrink-0 rounded-full object-cover ring-2 {featured
					? 'ring-primary'
					: 'ring-primary/20'}"
			/>
			<div class="min-w-0 flex-1">
				<strong class="block truncate">
					{channel.language[lang]}
					{#if featured}<span class="ml-1 text-xs text-primary">· {s('aboutFeatured')}</span>{/if}
				</strong>
				<span class="block truncate text-xs text-base-content/60">@{channel.username}</span>
			</div>
			{#if featured}
				<div class="flex flex-wrap gap-2 text-xs">
					<span class="badge badge-sm badge-primary"
						>{s('statsSubscribers')} {REACH.subscribers.toLocaleString('de-DE')}</span
					>
					<span class="badge badge-sm"
						>{s('aboutNetworkSubscribers')} {REACH.networkSubscribers.toLocaleString('de-DE')}</span
					>
					<span class="badge badge-sm">{s('statsErr')} {REACH.err}%</span>
					<span class="badge badge-sm">{s('statsErr24')} {REACH.err24}%</span>
				</div>
			{:else}
				<span class="text-xs text-base-content/40">—</span>
			{/if}
		</div>
	{/each}
</div>

<section class="tg-panel mt-4 p-4">
	<h2 class="text-lg font-bold">{s('statsInsights')}</h2>
	<p class="mt-1 text-xs opacity-60">{s('statsInsightsText')}</p>
	{#if data.paid && data.metrics}
		<p class="mt-4 text-sm font-semibold">{s('statsSubscribersTrend')}</p>
		{#if trend}
			<svg
				viewBox="0 0 100 40"
				preserveAspectRatio="none"
				class="mt-2 h-24 w-full"
				role="img"
				aria-label={s('statsSubscribersTrend')}
			>
				<polyline
					points={trend}
					fill="none"
					stroke="currentColor"
					stroke-width="1.5"
					vector-effect="non-scaling-stroke"
					class="text-primary"
				/>
			</svg>
			<p class="text-xs opacity-70">
				{s('statsGrowth')}: {growth > 0 ? '+' : ''}{growth.toLocaleString('de-DE')}
			</p>
		{:else}
			<p class="mt-2 text-sm opacity-60">{s('statsNoHistory')}</p>
		{/if}
		<dl class="mt-4 grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
			<div class="rounded-lg bg-base-200 p-3">
				<dt class="opacity-60">{s('aboutCitationIndex')}</dt>
				<dd class="font-bold">{data.metrics.citationIndex}</dd>
			</div>
			<div class="rounded-lg bg-base-200 p-3">
				<dt class="opacity-60">{s('aboutChannelsMentioning')}</dt>
				<dd class="font-bold">{data.metrics.mentioningChannels}</dd>
			</div>
			<div class="rounded-lg bg-base-200 p-3">
				<dt class="opacity-60">{s('aboutMentions')}</dt>
				<dd class="font-bold">{data.metrics.mentions.toLocaleString('de-DE')}</dd>
			</div>
			<div class="rounded-lg bg-base-200 p-3">
				<dt class="opacity-60">{s('statsChatMentions')}</dt>
				<dd class="font-bold">{data.metrics.chatMentions.toLocaleString('de-DE')}</dd>
			</div>
			<div class="rounded-lg bg-base-200 p-3">
				<dt class="opacity-60">{s('statsChatForwards')}</dt>
				<dd class="font-bold">{data.metrics.chatForwards.toLocaleString('de-DE')}</dd>
			</div>
			<div class="rounded-lg bg-base-200 p-3">
				<dt class="opacity-60">{s('statsErr')} / {s('statsErr24')}</dt>
				<dd class="font-bold">{REACH.err}% / {REACH.err24}%</dd>
			</div>
		</dl>
	{:else}
		<p class="mt-3 text-sm opacity-70">{s('statsUnlock')}</p>
		<a href="/pricing" class="btn mt-3 btn-primary btn-sm">{s('statsUpgrade')}</a>
	{/if}
</section>

<p class="mt-4 text-xs opacity-60">{s('statsNote')}</p>
<div class="mt-4 flex flex-wrap gap-3 text-sm">
	<a href="/about" class="font-semibold text-primary hover:underline">{s('uiAboutCta')}</a>
	<a href="/newsmix" class="font-semibold text-primary hover:underline">NewsMix →</a>
</div>
