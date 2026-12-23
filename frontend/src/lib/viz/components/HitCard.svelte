<script lang="ts">
	/** One result: the whole picture, how it belongs to the search, when and where. */
	import IconSame from '~icons/lucide/fingerprint';
	import IconText from '~icons/lucide/quote';
	import LoadingImage from '#lib/LoadingImage.svelte';
	import { ago } from '#lib/convert/time.js';
	import { formatDate } from '#lib/date.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import { channelName, kindName } from '../names.js';
	import { kindOf, postedAt, type Mode } from '../search.js';
	import { primaryLink, type SearchHit } from '../SearchHit.js';

	interface Props {
		hit: SearchHit;
		mode: Mode;
		now: number;
		/** The oldest post of the picture itself. */
		first: boolean;
		onopen: () => void;
	}
	let { hit, mode, now, first, onopen }: Props = $props();

	const link = $derived(primaryLink(hit));
	const kind = $derived(kindOf(hit.score, mode));
	const at = $derived(postedAt(hit));
</script>

<button type="button" class={['hit', kind]} onclick={onopen}>
	<span class="look">
		<LoadingImage src={hit.thumb_url} class="h-full w-full object-contain" block />
		{#if kind !== 'alike' || first}
			<span class="kind">
				{#if kind === 'text'}
					<IconText class="size-3.5" aria-hidden="true" />
				{:else}
					<IconSame class="size-3.5" aria-hidden="true" />
				{/if}
				{first ? m.vizFirst() : kindName(kind, mode)}
			</span>
		{/if}
	</span>
	{#if Number.isNaN(at)}
		<strong>{m.vizNoDate()}</strong>
	{:else}
		<strong>{ago(at, now, localeState.value)}</strong>
		<small>{formatDate(at)}</small>
	{/if}
	<span class="who">{channelName(link)}</span>
</button>

<style>
	.hit {
		display: grid;
		width: 100%;
		height: 100%;
		align-content: start;
		border: 1px solid var(--line);
		border-radius: 1.1rem;
		background: var(--card);
		padding: 0.4rem 0.4rem 0.7rem;
		text-align: left;
		transition:
			border-color 150ms,
			transform 150ms,
			box-shadow 150ms;
	}
	.hit:hover {
		border-color: var(--accent);
		transform: translateY(-2px);
		box-shadow: 0 10px 26px -16px rgb(0 0 0 / 0.5);
	}
	.hit:active {
		transform: scale(0.98);
	}
	.same,
	.text {
		border-color: color-mix(in srgb, var(--accent) 60%, var(--line));
	}
	.look {
		position: relative;
		display: block;
		aspect-ratio: 1;
		overflow: hidden;
		border-radius: 0.8rem;
		background: var(--bg-2);
		container-type: inline-size;
	}
	.kind {
		position: absolute;
		bottom: 0.4rem;
		left: 0.4rem;
		display: inline-flex;
		max-width: calc(100% - 0.8rem);
		align-items: center;
		gap: 0.3rem;
		border-radius: 999px;
		background: var(--accent);
		padding: 0.2rem 0.6rem;
		font-size: 0.72rem;
		font-weight: 700;
		white-space: nowrap;
		color: var(--accent-ink);
	}
	/* On a small card the longest names need the room of the icon. */
	@container (width < 10.5rem) {
		.kind :global(svg) {
			display: none;
		}
	}
	.hit > :not(.look) {
		overflow: hidden;
		padding-inline: 0.35rem;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	strong {
		margin-top: 0.55rem;
		font-size: 0.95rem;
		color: var(--strong);
	}
	small,
	.who {
		font-size: 0.78rem;
		color: var(--muted);
	}
	.who {
		color: var(--ink);
	}
	@media (prefers-reduced-motion: reduce) {
		.hit {
			transition: none;
		}
		.hit:is(:hover, :active) {
			transform: none;
		}
	}
</style>
