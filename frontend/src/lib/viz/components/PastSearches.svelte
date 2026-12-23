<script lang="ts">
	/** What was searched before in this browser. A press repeats it. */
	import { onMount } from 'svelte';
	import { flip } from 'svelte/animate';
	import IconText from '~icons/lucide/text-search';
	import IconX from '~icons/lucide/x';
	import { ago } from '#lib/convert/time.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { full } from '#lib/newsmix/format.js';
	import { m } from '#lib/paraglide/messages.js';
	import { toasts } from '#lib/toast.svelte.js';
	import { desk } from '../desk.svelte.js';
	import type { PastSearch } from '../past.js';
	import { past } from '../past.svelte.js';

	const FEW = 6;
	const locale = $derived(localeState.value);
	let all = $state(false);
	let now = $state(0);
	onMount(() => {
		past.ensureLoaded();
		now = Date.now();
	});
	const shown = $derived(all ? past.list : past.list.slice(0, FEW));

	function outcome({ first, found }: PastSearch): string {
		if (first) return m.vizFirstSeen({ when: ago(first, now, locale) });
		return found ? m.vizFound({ count: full(found, locale) }) : m.vizNothing();
	}

	/** Takes entries away and offers to put them back. */
	function without(change: () => void, message: string) {
		const before = past.list;
		change();
		toasts.show(message, {
			tone: 'info',
			action: { label: m.toastUndo(), run: () => past.set(before) }
		});
	}
</script>

{#if past.list.length && now}
	<section aria-labelledby="viz-past">
		<header>
			<h2 id="viz-past">{m.vizPast()}</h2>
			<p>{m.vizPastHint()}</p>
			<button
				type="button"
				class="quiet"
				onclick={() => without(() => past.set([]), m.vizPastCleared())}
			>
				{m.uiClear()}
			</button>
		</header>
		<ul>
			{#each shown as entry (entry.id)}
				<li animate:flip={{ duration: 200 }}>
					<button type="button" class="again" onclick={() => void desk.repeat(entry)}>
						<span class="thumb">
							{#if entry.picture}
								<img src={entry.picture} alt="" loading="lazy" />
							{:else}
								<IconText class="size-7" aria-hidden="true" />
							{/if}
						</span>
						<strong>{entry.text}</strong>
						<span class={['told', entry.first && 'known']}>{outcome(entry)}</span>
						<small>{ago(entry.at, now, locale)}</small>
					</button>
					<button
						type="button"
						class="forget"
						aria-label={m.vizPastForget({ name: entry.text })}
						onclick={() => without(() => past.remove(entry.id), entry.text)}
					>
						<IconX class="size-4" aria-hidden="true" />
					</button>
				</li>
			{/each}
		</ul>
		{#if past.list.length > FEW}
			<button type="button" class="quiet" onclick={() => (all = !all)} aria-expanded={all}>
				{all ? m.intelShowLess() : m.intelShowAll({ count: past.list.length })}
			</button>
		{/if}
	</section>
{/if}

<style>
	header {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0 0.8rem;
	}
	h2 {
		font-size: 1.15rem;
		font-weight: 800;
		color: var(--strong);
	}
	p {
		flex: 1;
		font-size: 0.85rem;
		white-space: nowrap;
		color: var(--muted);
	}
	.quiet {
		min-height: 2.75rem;
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--accent);
	}
	.quiet:hover {
		text-decoration: underline;
		text-underline-offset: 0.25em;
	}
	ul {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 10.2rem), 1fr));
		gap: 0.75rem;
	}
	li {
		position: relative;
	}
	.again {
		display: grid;
		width: 100%;
		height: 100%;
		align-content: start;
		border: 1px solid var(--line);
		border-radius: 1.1rem;
		background: var(--card);
		padding: 0.5rem 0.5rem 0.75rem;
		text-align: left;
		transition:
			border-color 150ms,
			transform 150ms;
	}
	.again:hover {
		border-color: var(--accent);
		transform: translateY(-2px);
	}
	.again:active {
		transform: scale(0.98);
	}
	.thumb {
		display: grid;
		aspect-ratio: 3 / 2;
		place-items: center;
		overflow: hidden;
		border-radius: 0.75rem;
		background: var(--bg-2);
		color: var(--accent);
	}
	.thumb img {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.again > :not(.thumb) {
		overflow: hidden;
		padding-inline: 0.3rem;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	strong {
		margin-top: 0.55rem;
		font-size: 0.9rem;
		color: var(--strong);
	}
	.told {
		font-size: 0.8rem;
		color: var(--ink);
	}
	.known {
		font-weight: 700;
		color: var(--accent);
	}
	small {
		font-size: 0.75rem;
		color: var(--muted);
	}
	.forget {
		position: absolute;
		top: 0.7rem;
		right: 0.7rem;
		display: grid;
		width: 2rem;
		height: 2rem;
		place-items: center;
		border-radius: 999px;
		background: rgb(4 10 20 / 0.62);
		color: #ffffff;
		opacity: 0;
		transition: opacity 150ms;
	}
	.forget::after {
		content: '';
		position: absolute;
		inset: -0.4rem;
	}
	li:is(:hover, :focus-within) .forget {
		opacity: 1;
	}
	@media (hover: none) {
		.forget {
			opacity: 1;
		}
	}
	@media (width < 40rem) {
		ul {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.again,
		.forget {
			transition: none;
		}
		.again:is(:hover, :active) {
			transform: none;
		}
	}
</style>
