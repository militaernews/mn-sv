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
			<div
				class="steps-by flex items-center text-[0.85rem] text-muted tabular-nums whitespace-nowrap"
			>
				<button
					type="button"
					class="grid size-11 place-items-center rounded-full text-strong enabled:hover:bg-page-2 disabled:opacity-30"
					aria-label={m.vizPrevious()}
					disabled={!at}
					onclick={() => step(-1)}
				>
					<IconLeft class="size-5" aria-hidden="true" />
				</button>
				<span aria-label={m.vizResultOf({ number: at + 1, count: list.length })}>
					{at + 1}/{list.length}
				</span>
				<button
					type="button"
					class="grid size-11 place-items-center rounded-full text-strong enabled:hover:bg-page-2 disabled:opacity-30"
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
		<div class="view grid grid-cols-[minmax(0,1fr)] gap-4">
			{#key shown.thumb_url}
				{#if asked.shot}
					<Overlay mine={asked.shot} theirs={shown.thumb_url} alt={kindName(kind, asked.mode)} />
				{:else}
					<div class="alone h-[min(24rem,52dvh)] overflow-hidden rounded-[0.9rem] bg-[#0b1220]">
						<LoadingImage
							src={shown.thumb_url}
							alt={kindName(kind, asked.mode)}
							class="h-full w-full object-contain"
							block
						/>
					</div>
				{/if}
			{/key}

			<div class="why flex items-center gap-4">
				{#if points}
					<div class="print w-16 flex-none [&_.points]:gap-[2px]">
						<Fingerprint agree={points} />
					</div>
				{/if}
				<div>
					<h3 class="text-[1.1rem] font-extrabold text-strong">{kindName(kind, asked.mode)}</h3>
					{#if points}
						<p class="text-sm leading-[1.5] text-muted">{m.vizPoints({ count: points })}</p>
					{:else if asked.mode === 'picture' && shown.score > 0}
						<p class="text-sm leading-[1.5] text-muted">
							{m.vizLikeness({ percent: percent.format(shown.score) })}
						</p>
						<p class="text-sm leading-[1.5] text-muted">{m.vizAlikeText()}</p>
					{/if}
				</div>
			</div>

			{#if link}
				<a
					class="from flex items-center gap-3 rounded-2xl border border-line px-3 py-[0.65rem] transition-colors duration-150 hover:border-accent motion-reduce:transition-none"
					href="/newsmix/channel/{link.channel_id}"
					title={m.vizChannelPage()}
				>
					<ChannelAvatar
						name={channelName(link)}
						username={link.channel_username}
						avatarUrl={link.channel_avatar}
						size="sm"
					/>
					<span class="grid min-w-0">
						<strong class="truncate text-strong">{channelName(link)}</strong>
						<small class="text-[0.8rem] text-muted">
							{formatDateTime(link.posted_at)} · {ago(postedAt(shown), now, localeState.value)}
						</small>
					</span>
				</a>
			{:else}
				<p class="text-sm leading-[1.5] text-muted">{m.vizNoDate()}</p>
			{/if}

			<div class="acts flex flex-wrap gap-2">
				{#if link}
					<a
						class="main inline-flex min-h-11 items-center gap-[0.45rem] rounded-full border border-accent bg-accent px-4 text-sm font-bold text-accent-ink transition-[border-color,transform,translate,scale] duration-150 hover:border-accent active:scale-[0.97] motion-reduce:transition-none"
						href={messageUrl(link)}
						target="_blank"
						rel="noopener noreferrer"
					>
						<IconOpen class="size-4" aria-hidden="true" />{m.vizOpenPost()}
					</a>
				{/if}
				<button
					type="button"
					class="inline-flex min-h-11 items-center gap-[0.45rem] rounded-full border border-line bg-card px-4 text-sm font-bold text-strong transition-[border-color,transform,translate,scale] duration-150 hover:border-accent active:scale-[0.97] motion-reduce:transition-none"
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
						class="inline-flex min-h-11 items-center gap-[0.45rem] rounded-full border border-line bg-card px-4 text-sm font-bold text-strong transition-[border-color,transform,translate,scale] duration-150 hover:border-accent active:scale-[0.97] motion-reduce:transition-none"
						onclick={() => copyText(messageUrl(link), m.nmLinkCopied(), m.toastCopyFailed())}
					>
						<IconCopy class="size-4" aria-hidden="true" />{m.vizCopyLink()}
					</button>
				{/if}
				{#if shown.origin && shown.backup}
					<a
						class="inline-flex min-h-11 items-center gap-[0.45rem] rounded-full border border-line bg-card px-4 text-sm font-bold text-strong transition-[border-color,transform,translate,scale] duration-150 hover:border-accent active:scale-[0.97] motion-reduce:transition-none"
						href={messageUrl(shown.backup)}
						target="_blank"
						rel="noopener noreferrer"
					>
						<IconBackup class="size-4" aria-hidden="true" />{m.vizBackup()}
					</a>
				{/if}
			</div>

			<Spread item={shown.item_id} />
		</div>
	{/if}
</BottomSheet>
