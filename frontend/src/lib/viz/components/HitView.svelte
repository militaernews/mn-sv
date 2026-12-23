<script lang="ts">
	/** One result in full: against the searched picture, where it was posted, who had it first. */
	import IconBackup from '~icons/lucide/archive';
	import IconLeft from '~icons/lucide/chevron-left';
	import IconRight from '~icons/lucide/chevron-right';
	import IconCopy from '~icons/lucide/copy';
	import IconOpen from '~icons/lucide/external-link';
	import IconScan from '~icons/lucide/scan-search';
	import LoadingImage from '#lib/LoadingImage.svelte';
	import { ago } from '#lib/convert/time.js';
	import { formatDateTime } from '#lib/date.js';
	import { localeState } from '#lib/locale.svelte.js';
	import ChannelAvatar from '#lib/newsmix/components/ChannelAvatar.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { copyText } from '#lib/toast.svelte.js';
	import { desk, type Asked } from '../desk.svelte.js';
	import { channelName, kindName } from '../names.js';
	import { agreeing, kindOf, postedAt } from '../search.js';
	import { messageUrl, primaryLink, type SearchHit } from '../SearchHit.js';
	import BottomSheet from '#lib/BottomSheet.svelte';
	import Fingerprint from './Fingerprint.svelte';
	import Overlay from './Overlay.svelte';
	import Spread from './Spread.svelte';

	interface Props {
		asked: Asked;
		/** The results as listed on the page, to go from one to the next. */
		list: readonly SearchHit[];
		hit: SearchHit | null;
		now: number;
	}
	let { asked, list, hit = $bindable(), now }: Props = $props();

	/** Stays while the sheet closes, so that it does not empty on its way out. */
	let last = $state.raw<SearchHit | null>(null);
	$effect.pre(() => {
		if (hit) last = hit;
	});
	const shown = $derived(hit ?? last);

	const at = $derived(shown ? list.indexOf(shown) : -1);
	const link = $derived(shown ? primaryLink(shown) : null);
	const kind = $derived(shown ? kindOf(shown.score, asked.mode) : 'alike');
	const points = $derived(shown && asked.mode === 'picture' ? agreeing(shown.score) : null);
	const percent = $derived(
		new Intl.NumberFormat(localeState.value, { style: 'percent', maximumFractionDigits: 0 })
	);

	function step(by: number) {
		const next = list[at + by];
		if (next) hit = next;
	}

	function key(event: KeyboardEvent) {
		// The comparison slider needs the arrow keys itself.
		if (event.target instanceof HTMLInputElement || event.altKey || event.metaKey) return;
		if (event.key === 'ArrowLeft') step(-1);
		else if (event.key === 'ArrowRight') step(1);
	}
</script>

<BottomSheet
	bind:open={
		() => hit !== null,
		(open) => {
			if (!open) hit = null;
		}
	}
	title={channelName(link)}
	onkeydown={key}
>
	{#snippet controls()}
		{#if list.length > 1 && at >= 0}
			<div class="steps-by">
				<button type="button" aria-label={m.vizPrevious()} disabled={!at} onclick={() => step(-1)}>
					<IconLeft class="size-5" aria-hidden="true" />
				</button>
				<span aria-label={m.vizResultOf({ number: at + 1, count: list.length })}>
					{at + 1}/{list.length}
				</span>
				<button
					type="button"
					aria-label={m.vizNext()}
					disabled={at === list.length - 1}
					onclick={() => step(1)}
				>
					<IconRight class="size-5" aria-hidden="true" />
				</button>
			</div>
		{/if}
	{/snippet}

	{#if shown}
		<div class="view">
			{#key shown.thumb_url}
				{#if asked.shot}
					<Overlay mine={asked.shot} theirs={shown.thumb_url} alt={kindName(kind, asked.mode)} />
				{:else}
					<div class="alone">
						<LoadingImage
							src={shown.thumb_url}
							alt={kindName(kind, asked.mode)}
							class="h-full w-full object-contain"
							block
						/>
					</div>
				{/if}
			{/key}

			<div class="why">
				{#if points}
					<div class="print"><Fingerprint agree={points} /></div>
				{/if}
				<div>
					<h3>{kindName(kind, asked.mode)}</h3>
					{#if points}
						<p>{m.vizPoints({ count: points })}</p>
					{:else if asked.mode === 'picture' && shown.score > 0}
						<p>{m.vizLikeness({ percent: percent.format(shown.score) })}</p>
						<p>{m.vizAlikeText()}</p>
					{/if}
				</div>
			</div>

			{#if link}
				<a class="from" href="/newsmix/channel/{link.channel_id}" title={m.vizChannelPage()}>
					<ChannelAvatar
						name={channelName(link)}
						username={link.channel_username}
						avatarUrl={link.channel_avatar}
						size="sm"
					/>
					<span>
						<strong>{channelName(link)}</strong>
						<small>
							{formatDateTime(link.posted_at)} · {ago(postedAt(shown), now, localeState.value)}
						</small>
					</span>
				</a>
			{:else}
				<p>{m.vizNoDate()}</p>
			{/if}

			<div class="acts">
				{#if link}
					<a class="main" href={messageUrl(link)} target="_blank" rel="noopener noreferrer">
						<IconOpen class="size-4" aria-hidden="true" />{m.vizOpenPost()}
					</a>
				{/if}
				<button
					type="button"
					onclick={() => {
						hit = null;
						desk.openHit(shown.thumb_url, channelName(link));
					}}
				>
					<IconScan class="size-4" aria-hidden="true" />{m.vizLikeThis()}
				</button>
				{#if link}
					<button
						type="button"
						onclick={() => copyText(messageUrl(link), m.nmLinkCopied(), m.toastCopyFailed())}
					>
						<IconCopy class="size-4" aria-hidden="true" />{m.vizCopyLink()}
					</button>
				{/if}
				{#if shown.origin && shown.backup}
					<a href={messageUrl(shown.backup)} target="_blank" rel="noopener noreferrer">
						<IconBackup class="size-4" aria-hidden="true" />{m.vizBackup()}
					</a>
				{/if}
			</div>

			<Spread item={shown.item_id} />
		</div>
	{/if}
</BottomSheet>

<style>
	.view {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1rem;
	}
	.alone {
		height: min(24rem, 52dvh);
		overflow: hidden;
		border-radius: 0.9rem;
		background: #0b1220;
	}
	.steps-by {
		display: flex;
		align-items: center;
		font-size: 0.85rem;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
		color: var(--muted);
	}
	.steps-by button {
		display: grid;
		width: 2.75rem;
		height: 2.75rem;
		place-items: center;
		border-radius: 999px;
		color: var(--strong);
	}
	.steps-by button:hover:not(:disabled) {
		background: var(--bg-2);
	}
	.steps-by button:disabled {
		opacity: 0.3;
	}
	.why {
		display: flex;
		align-items: center;
		gap: 1rem;
	}
	.print {
		width: 4rem;
		flex: none;
	}
	.print :global(.points) {
		gap: 2px;
	}
	h3 {
		font-size: 1.1rem;
		font-weight: 800;
		color: var(--strong);
	}
	p {
		font-size: 0.875rem;
		line-height: 1.5;
		color: var(--muted);
	}
	.from {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		border: 1px solid var(--line);
		border-radius: 1rem;
		padding: 0.65rem 0.75rem;
		transition: border-color 150ms;
	}
	.from:hover {
		border-color: var(--accent);
	}
	.from span {
		display: grid;
		min-width: 0;
	}
	.from strong {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: var(--strong);
	}
	.from small {
		font-size: 0.8rem;
		color: var(--muted);
	}
	.acts {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}
	.acts > * {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.45rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		padding: 0 1rem;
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
	@media (prefers-reduced-motion: reduce) {
		.acts > *,
		.from {
			transition: none;
		}
	}
</style>
