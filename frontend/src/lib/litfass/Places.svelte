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
		<p class="earned">
			{m.litfassEarned({ stars: new Intl.NumberFormat(localeState.value).format(earned) })}
		</p>
	{/if}
	<ul>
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
	<ul aria-busy="true" aria-label={m.litfassLoading()}>
		{#each [0, 1] as row (row)}<li class="ghost"></li>{/each}
	</ul>
{/if}

{#if places}
	<section aria-labelledby="lf-register-title">
		<h3 id="lf-register-title">
			{places.length ? m.litfassRegisterAnother() : m.litfassRegisterFirst()}
		</h3>
		<p>{m.litfassRegisterText()}</p>
		<ol>
			<li>{m.litfassRegisterOpen()}</li>
			<li>{m.litfassRegisterSend()} <code>/register</code></li>
			<li>{m.litfassRegisterAnswer()}</li>
		</ol>
		<a class="lf-button is-main" href={BOT} target="_blank" rel="noreferrer">
			<IconExternalLink class="size-4" aria-hidden="true" />{m.litfassOpenBot()}
		</a>
	</section>
{/if}

<style>
	.earned {
		display: flex;
		min-height: 2.75rem;
		align-items: center;
		font-size: 0.9rem;
		color: var(--muted);
	}
	ul {
		display: grid;
		gap: 1rem;
	}
	.ghost {
		height: 15rem;
		border-radius: 1.25rem;
		background: var(--bg-2);
	}
	section {
		display: grid;
		justify-items: start;
		gap: 0.7rem;
		margin-top: 1.25rem;
		border: 1px dashed var(--line);
		border-radius: 1.25rem;
		padding: 1.25rem;
	}
	h3 {
		font-size: 1.1rem;
		font-weight: 800;
		color: var(--strong);
	}
	section p,
	ol {
		max-width: 44rem;
		font-size: 0.9rem;
		line-height: 1.5;
	}
	ol {
		display: grid;
		list-style: decimal inside;
		gap: 0.25rem;
	}
	code {
		border-radius: 0.4rem;
		background: var(--code);
		padding: 0.1rem 0.4rem;
		font-size: 0.85em;
	}
	@media (prefers-reduced-motion: no-preference) {
		.ghost {
			animation: breathe 1.4s ease-in-out infinite alternate;
		}
	}
	@keyframes breathe {
		to {
			opacity: 0.45;
		}
	}
</style>
