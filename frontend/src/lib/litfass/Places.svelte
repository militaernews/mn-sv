<script lang="ts">
	/** The placements of an account: where adverts appear, by which rules, and what runs there. */
	import IconExternalLink from '~icons/lucide/external-link';
	import { localeState } from '#lib/locale.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import { problem } from './api.js';
	import Failed from './Failed.svelte';
	import { t } from './i18n.js';
	import type { Manager } from './manager.svelte.js';
	import { BOT } from './names.js';
	import PlaceCard from './PlaceCard.svelte';

	let { manager }: { manager: Manager } = $props();
	const places = $derived(manager.places.value);
	const results = $derived(new Map(manager.stats.value?.placements.map((row) => [row.id, row])));
	const earned = $derived(manager.me.value?.earnings ?? 0);
</script>

<h2 class="sr-only">{m.litfassTabsPlacements()}</h2>
{#if places?.length}
	{#if earned}
		<p class="earned flex min-h-11 items-center text-[0.9rem] text-muted">
			{m.litfassEarned({ stars: new Intl.NumberFormat(localeState.value).format(earned) })}
		</p>
	{/if}
	<ul class="grid gap-4">
		{#each places as place (place.id)}
			<li>
				<PlaceCard
					{place}
					{manager}
					result={results.get(place.id)}
					days={manager.stats.value?.days}
				/>
			</li>
		{/each}
	</ul>
{:else if manager.places.failure}
	<Failed
		text={problem(manager.places.failure, t)}
		busy={manager.places.busy}
		retry={manager.places.load}
	/>
{:else if !places}
	<ul aria-busy="true" aria-label={m.litfassLoading()} class="grid gap-4">
		{#each [0, 1] as row (row)}<li
				class="ghost h-60 animate-pulse rounded-[1.25rem] bg-page-2 motion-reduce:animate-none"
			></li>{/each}
	</ul>
{/if}

{#if places}
	<section
		aria-labelledby="lf-register-title"
		class="mt-5 grid justify-items-start gap-[0.7rem] rounded-[1.25rem] border border-dashed border-line p-5"
	>
		<h3 id="lf-register-title" class="text-[1.1rem] font-extrabold text-strong">
			{places.length ? m.litfassRegisterAnother() : m.litfassRegisterFirst()}
		</h3>
		<p class="max-w-[44rem] text-[0.9rem] leading-normal">{m.litfassRegisterText()}</p>
		<ol class="grid max-w-[44rem] list-inside list-decimal gap-1 text-[0.9rem] leading-normal">
			<li>{m.litfassRegisterOpen()}</li>
			<li>
				{m.litfassRegisterSend()}
				<code class="rounded-[0.4rem] bg-code px-[0.4rem] py-[0.1rem] [font-size:0.85em]"
					>/register</code
				>
			</li>
			<li>{m.litfassRegisterAnswer()}</li>
		</ol>
		<a
			class="btn btn-primary h-auto min-h-11 rounded-full border-transparent px-4 text-sm font-bold shadow-none transition-colors active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
			href={BOT}
			target="_blank"
			rel="noreferrer"
		>
			<IconExternalLink class="size-4" aria-hidden="true" />{m.litfassOpenBot()}
		</a>
	</section>
{/if}
