<script lang="ts">
	/** The answer in one sentence: posted first then and there, no copy known, or nothing at all. */
	import IconCompare from '~icons/lucide/columns-2';
	import IconCopy from '~icons/lucide/copy';
	import IconOpen from '~icons/lucide/external-link';
	import IconSame from '~icons/lucide/fingerprint';
	import IconAlike from '~icons/lucide/images';
	import IconNothing from '~icons/lucide/search-x';
	import IconWords from '~icons/lucide/text-search';
	import LoadingImage from '#lib/LoadingImage.svelte';
	import { ago } from '#lib/convert/time.js';
	import { formatDate, formatDateTime } from '#lib/date.js';
	import { localeState } from '#lib/locale.svelte.js';
	import ChannelAvatar from '#lib/newsmix/components/ChannelAvatar.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { copyText } from '#lib/toast.svelte.js';
	import { desk, type Asked } from '../desk.svelte.js';
	import { channelName } from '../names.js';
	import { kindOf, oldest, postedAt } from '../search.js';
	import { messageUrl, primaryLink, type SearchHit } from '../SearchHit.js';
	import Examples from './Examples.svelte';

	interface Props {
		asked: Asked;
		hits: readonly SearchHit[];
		now: number;
		onopen: (hit: SearchHit) => void;
	}
	let { asked, hits, now, onopen }: Props = $props();

	const picture = $derived(asked.mode === 'picture');
	const same = $derived(hits.filter((hit) => kindOf(hit.score, asked.mode) === 'same'));
	const first = $derived(oldest(same) ?? same[0] ?? null);
	const link = $derived(first && primaryLink(first));
	const at = $derived(first ? postedAt(first) : NaN);

	/** The oldest and the newest post among results for words. */
	const period = $derived.by(() => {
		const times = hits.map(postedAt).filter((time) => !Number.isNaN(time));
		if (times.length < 2) return null;
		return { from: formatDate(Math.min(...times)), to: formatDate(Math.max(...times)) };
	});

	function widen() {
		desk.within = '';
		void desk.again();
	}
	function looser() {
		desk.loose = true;
		void desk.again();
	}
</script>

{#snippet wider()}
	{#if (picture && !asked.loose && !same.length) || asked.within}
		<div class="acts">
			{#if asked.within}
				<button type="button" class="main" onclick={widen}>{m.vizWiden()}</button>
			{/if}
			{#if picture && !asked.loose && !same.length}
				<button type="button" class={[!asked.within && 'main']} onclick={looser}>
					{m.vizLooser()}
				</button>
			{/if}
		</div>
		{#if picture && !asked.loose && !same.length}<p class="small">{m.vizLooserText()}</p>{/if}
	{/if}
{/snippet}

{#if first}
	<article class="answer found">
		<button type="button" class="proof" onclick={() => onopen(first)} aria-label={m.vizCompare()}>
			<LoadingImage
				src={first.thumb_url}
				class="h-full w-full object-contain"
				loading="eager"
				block
			/>
			<span><IconCompare class="size-4" aria-hidden="true" />{m.vizCompare()}</span>
		</button>
		<div class="told">
			<p class="kind"><IconSame class="size-4" aria-hidden="true" />{m.vizSame()}</p>
			<h2>
				{Number.isNaN(at)
					? m.vizNoDate()
					: m.vizFirstSeen({ when: ago(at, now, localeState.value) })}
			</h2>
			{#if link}
				<p class="where">
					<ChannelAvatar
						name={channelName(link)}
						username={link.channel_username}
						avatarUrl={link.channel_avatar}
						size="xs"
					/>
					<span
						><b>{channelName(link)}</b>
						<time datetime={link.posted_at}>{formatDateTime(link.posted_at)}</time></span
					>
				</p>
				<div class="acts">
					<a class="main" href={messageUrl(link)} target="_blank" rel="noopener noreferrer">
						<IconOpen class="size-4" aria-hidden="true" />{m.vizOpenPost()}
					</a>
					<button
						type="button"
						onclick={() => copyText(messageUrl(link), m.nmLinkCopied(), m.toastCopyFailed())}
					>
						<IconCopy class="size-4" aria-hidden="true" />{m.vizCopyLink()}
					</button>
				</div>
			{/if}
			<p class="small">{m.vizFirstNote()}</p>
		</div>
	</article>
{:else if !hits.length}
	<article class="answer">
		<span class="sign" aria-hidden="true"><IconNothing class="size-7" /></span>
		<div class="told">
			<h2>{m.vizNothing()}</h2>
			<p>{picture ? m.vizNothingText() : m.vizNothingWords()}</p>
			{@render wider()}
			{#if !picture}<Examples />{/if}
		</div>
	</article>
{:else if picture}
	<article class="answer">
		<span class="sign" aria-hidden="true"><IconAlike class="size-7" /></span>
		<div class="told">
			<h2>{m.vizNoCopy()}</h2>
			<p>{m.vizNoCopyText()}</p>
			{@render wider()}
		</div>
	</article>
{:else}
	<article class="answer slim">
		<span class="sign" aria-hidden="true"><IconWords class="size-6" /></span>
		<div class="told">
			<h2>{m.vizWordsFor({ words: asked.text })}</h2>
			{#if period}<p>{m.vizBetween(period)}</p>{/if}
		</div>
	</article>
{/if}

<style>
	.answer {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		align-items: start;
		gap: 1rem 1.25rem;
		border: 1px solid var(--line);
		border-radius: 1.4rem;
		background: var(--card);
		padding: 1.1rem 1.25rem;
	}
	.found {
		border-color: color-mix(in srgb, var(--accent) 55%, var(--line));
		background: linear-gradient(
			135deg,
			color-mix(in srgb, var(--accent-soft) 70%, var(--card)),
			var(--card) 60%
		);
	}
	.proof {
		position: relative;
		width: clamp(6.5rem, 24vw, 11rem);
		aspect-ratio: 1;
		overflow: hidden;
		border-radius: 1rem;
		background: #0b1220;
		transition: transform 180ms ease;
	}
	.proof:hover {
		transform: scale(1.02);
	}
	.proof > span:last-child {
		position: absolute;
		right: 0.5rem;
		bottom: 0.5rem;
		left: 0.5rem;
		display: flex;
		min-height: 2rem;
		align-items: center;
		justify-content: center;
		gap: 0.35rem;
		border-radius: 999px;
		background: rgb(4 10 20 / 0.78);
		font-size: 0.78rem;
		font-weight: 700;
		color: #ffffff;
	}
	.sign {
		display: grid;
		width: 3.4rem;
		height: 3.4rem;
		place-items: center;
		border-radius: 1rem;
		background: var(--bg-2);
		color: var(--accent);
	}
	.told {
		display: grid;
		min-width: 0;
		gap: 0.4rem;
	}
	.kind {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		font-size: 0.85rem;
		font-weight: 700;
		color: var(--accent);
	}
	h2 {
		font-size: clamp(1.25rem, 1rem + 1.4vw, 1.75rem);
		font-weight: 800;
		line-height: 1.2;
		overflow-wrap: anywhere;
		text-wrap: balance;
		color: var(--strong);
	}
	p {
		font-size: 0.95rem;
		line-height: 1.5;
		color: var(--ink);
	}
	.small {
		font-size: 0.82rem;
		color: var(--muted);
	}
	.where {
		display: flex;
		align-items: center;
		gap: 0.6rem;
	}
	.where > span {
		display: flex;
		min-width: 0;
		flex-wrap: wrap;
		gap: 0 0.6rem;
	}
	.where b {
		color: var(--strong);
	}
	.where time {
		color: var(--muted);
	}
	.acts {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin-top: 0.35rem;
	}
	.acts > * {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.45rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--card);
		padding: 0 1.1rem;
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--strong);
		transition:
			border-color 150ms,
			transform 150ms;
	}
	.acts > :hover {
		border-color: var(--accent);
	}
	.acts > :active {
		transform: scale(0.97);
	}
	.acts .main {
		border-color: var(--accent);
		background: var(--accent);
		color: var(--accent-ink);
	}
	@media (width < 30rem) {
		.answer {
			padding: 0.9rem;
		}
		.found .told {
			display: contents;
		}
		.found :is(.acts, .small, .where) {
			grid-column: 1 / -1;
		}
		.found .kind {
			align-self: end;
		}
		.found {
			row-gap: 0.5rem;
		}
		.found .proof {
			grid-row: 1 / 3;
		}
		.found .acts > * {
			flex: 1;
			justify-content: center;
			white-space: nowrap;
		}
	}
	@media (prefers-reduced-motion: no-preference) {
		.answer {
			animation: arrive 260ms ease-out;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.proof,
		.acts > * {
			transition: none;
		}
	}
	@keyframes arrive {
		from {
			opacity: 0;
			transform: translateY(8px);
		}
	}
</style>
