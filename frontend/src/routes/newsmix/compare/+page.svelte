<script lang="ts">
	import { untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import SeoHead from '#lib/SeoHead.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { compact, full } from '#lib/newsmix/format.js';
	import { duel } from '#lib/newsmix/compare.js';
	import { regionFlag, regionName } from '#lib/newsmix/regions.js';
	import { categoryLabel, isCategory } from '#lib/newsmix/analysis.js';
	import { channelPath } from '#lib/newsmix/links.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const locale = $derived(localeState.value);

	const sides: ('a' | 'b')[] = ['a', 'b'];
	let picked = $state(
		untrack(() => ({ a: String(data.a?.channelId ?? ''), b: String(data.b?.channelId ?? '') }))
	);

	// Back/forward and shared links keep the selects in step with the URL.
	$effect(() => {
		picked = { a: String(data.a?.channelId ?? ''), b: String(data.b?.channelId ?? '') };
	});

	/** Keeps both selections in the URL so a comparison can be shared. */
	function pick(side: 'a' | 'b', value: string) {
		picked = { ...picked, [side]: value };
		const url = new URL(page.url.href);
		for (const key of sides) {
			if (picked[key]) url.searchParams.set(key, picked[key]);
			else url.searchParams.delete(key);
		}
		// A real (replacing) navigation, so the load re-runs for the picked pair.
		void goto(url.href, { replace: true, reset: false });
	}

	const figures = $derived(
		data.a && data.b
			? [
					{
						label: m.nmSubscribers(),
						a: data.a.subscribers,
						b: data.b.subscribers,
						format: (value: number) => compact(value, locale)
					},
					{
						label: m.nmPosts(),
						a: data.a.posts,
						b: data.b.posts,
						format: (value: number) => full(value, locale)
					},
					{
						label: m.nmTimesCited(),
						a: data.a.cited,
						b: data.b.cited,
						format: (value: number) => full(value, locale)
					}
				]
			: []
	);

	const meta = (channel: NonNullable<typeof data.a>) =>
		[
			channel.region
				? `${regionFlag(channel.region) ?? ''} ${regionName(channel.region, locale)}`.trim()
				: null,
			channel.language,
			isCategory(channel.category) ? categoryLabel(channel.category) : null,
			channel.official ? m.nmOfficial() : null
		].filter((value): value is string => !!value);
</script>

<SeoHead title={m.nmCompareTitle()} description={m.nmCompareText()} path="/newsmix/compare" />

<header class="mb-4">
	<h1 class="text-2xl font-extrabold tracking-tight sm:text-3xl">{m.nmCompareTitle()}</h1>
	<p class="mt-1 text-sm text-base-content/60">{m.nmCompareText()}</p>
</header>

<div class="grid gap-3 sm:grid-cols-2">
	{#each sides as side, i (side)}
		<label class="tg-panel flex flex-col gap-1 p-3">
			<span class="text-xs font-semibold text-base-content/60"
				>{m.nmComparePick({ n: String(i + 1) })}</span
			>
			<select
				class="select w-full select-sm"
				bind:value={picked[side]}
				onchange={(event) => pick(side, event.currentTarget.value)}
			>
				<option value="">…</option>
				{#each data.options as option (option.channelId)}
					<option value={option.channelId}
						>{option.name}{option.username ? ` @${option.username}` : ''}</option
					>
				{/each}
			</select>
		</label>
	{/each}
</div>

{#if data.a && data.b}
	<div class="mt-3 grid gap-3 sm:grid-cols-2">
		{#each [data.a, data.b] as channel (channel.channelId)}
			<div class="tg-panel p-3">
				<a
					class="font-semibold hover:underline"
					href={channelPath(channel.channelId, channel.username)}>{channel.name}</a
				>
				{#if channel.username}
					<p class="text-xs text-base-content/60">@{channel.username}</p>
				{/if}
				<ul class="mt-1 flex flex-wrap gap-1">
					{#each meta(channel) as tag (tag)}
						<li class="badge badge-xs">{tag}</li>
					{/each}
				</ul>
			</div>
		{/each}
	</div>

	<ul class="tg-panel mt-3 divide-y divide-base-300/40 px-4">
		{#each figures as row (row.label)}
			{@const winner = duel(row.a, row.b)}
			<li class="grid grid-cols-[1fr_auto_1fr] items-center gap-2 py-2 text-sm">
				<span
					class="text-right font-mono tabular-nums {winner === 'b'
						? 'text-base-content/50'
						: ''} {winner === 'a' ? 'font-extrabold' : ''}"
				>
					{row.a == null ? '—' : row.format(row.a)}
				</span>
				<span class="text-xs text-base-content/60">{row.label}</span>
				<span
					class="font-mono tabular-nums {winner === 'a' ? 'text-base-content/50' : ''} {winner ===
					'b'
						? 'font-extrabold'
						: ''}"
				>
					{row.b == null ? '—' : row.format(row.b)}
				</span>
			</li>
		{/each}
	</ul>
{:else}
	<p class="tg-panel mt-3 p-6 text-center text-sm text-base-content/60">{m.nmCompareEmpty()}</p>
{/if}
