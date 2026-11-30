<script lang="ts">
	import SeoHead from '#lib/SeoHead.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { CHANNELS } from '#lib/projects.js';
	import { REACH } from '#lib/reach.js';

	const s = (key: string) =>
		(m as unknown as Record<string, (() => string) | undefined>)[key]?.() ?? '';
	const lang = $derived(localeState.value);
	// These figures come from the German channel only, not from the whole network.
	const flagship = CHANNELS.find((channel) => channel.username === 'MilitaerNews')!;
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
			<img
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

<p class="mt-4 text-xs opacity-60">{s('statsNote')}</p>
<div class="mt-4 flex flex-wrap gap-3 text-sm">
	<a href="/about" class="font-semibold text-primary hover:underline">{s('uiAboutCta')}</a>
	<a href="/newsmix" class="font-semibold text-primary hover:underline">NewsMix →</a>
</div>
