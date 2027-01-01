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
		<div class="acts mt-[0.35rem] flex flex-wrap gap-2">
			{#if asked.within}
				<button
					type="button"
					class="main inline-flex min-h-11 items-center gap-[0.45rem] rounded-full border border-accent bg-accent px-[1.1rem] text-sm font-bold text-accent-ink transition-[border-color,transform,translate,scale] duration-150 hover:border-accent active:scale-[0.97] motion-reduce:transition-none"
					onclick={widen}>{m.vizWiden()}</button
				>
			{/if}
			{#if picture && !asked.loose && !same.length}
				<button
					type="button"
					class={[
						'inline-flex min-h-11 items-center gap-[0.45rem] rounded-full border px-[1.1rem] text-sm font-bold transition-[border-color,transform,translate,scale] duration-150 hover:border-accent active:scale-[0.97] motion-reduce:transition-none',
						!asked.within
							? 'main border-accent bg-accent text-accent-ink'
							: 'border-line bg-card text-strong'
					]}
					onclick={looser}
				>
					{m.vizLooser()}
				</button>
			{/if}
		</div>
		{#if picture && !asked.loose && !same.length}<p
				class="small text-[0.82rem] leading-[1.5] text-muted"
			>
				{m.vizLooserText()}
			</p>{/if}
	{/if}
{/snippet}

{#if first}
	<article
		class="answer found grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-5 gap-y-4 rounded-[1.4rem] border border-[color-mix(in_srgb,var(--accent)_55%,var(--line))] bg-[linear-gradient(135deg,color-mix(in_srgb,var(--accent-soft)_70%,var(--card)),var(--card)_60%)] px-5 py-[1.1rem] motion-safe:animate-[arrive_260ms_ease-out] max-[30rem]:gap-y-2 max-[30rem]:p-[0.9rem]"
	>
		<button
			type="button"
			class="proof relative aspect-square w-[clamp(6.5rem,24vw,11rem)] overflow-hidden rounded-2xl bg-[#0b1220] transition-transform duration-[180ms] hover:scale-[1.02] motion-reduce:transition-none max-[30rem]:[grid-row:1/3]"
			onclick={() => onopen(first)}
			aria-label={m.vizCompare()}
		>
			<LoadingImage
				src={first.thumb_url}
				class="h-full w-full object-contain"
				loading="eager"
				block
			/>
			<span
				class="absolute right-2 bottom-2 left-2 flex min-h-8 items-center justify-center gap-[0.35rem] rounded-full bg-[rgb(4_10_20/0.78)] text-[0.78rem] font-bold text-white"
				><IconCompare class="size-4" aria-hidden="true" />{m.vizCompare()}</span
			>
		</button>
		<div class="told grid min-w-0 gap-[0.4rem] max-[30rem]:contents">
			<p
				class="kind flex items-center gap-[0.4rem] text-[0.85rem] font-bold text-accent max-[30rem]:self-end"
			>
				<IconSame class="size-4" aria-hidden="true" />{m.vizSame()}
			</p>
			<h2
				class="text-[clamp(1.25rem,1rem_+_1.4vw,1.75rem)] leading-[1.2] font-extrabold text-balance text-strong [overflow-wrap:anywhere]"
			>
				{Number.isNaN(at)
					? m.vizNoDate()
					: m.vizFirstSeen({ when: ago(at, now, localeState.value) })}
			</h2>
			{#if link}
				<p
					class="where flex items-center gap-[0.6rem] text-[0.95rem] leading-[1.5] text-ink max-[30rem]:col-span-full"
				>
					<ChannelAvatar
						name={channelName(link)}
						username={link.channel_username}
						avatarUrl={link.channel_avatar}
						size="xs"
					/>
					<span class="flex min-w-0 flex-wrap gap-x-[0.6rem] gap-y-0"
						><b class="text-strong">{channelName(link)}</b>
						<time class="text-muted" datetime={link.posted_at}
							>{formatDateTime(link.posted_at)}</time
						></span
					>
				</p>
				<div
					class="acts mt-[0.35rem] flex flex-wrap gap-2 max-[30rem]:col-span-full max-[30rem]:[&>*]:flex-1 max-[30rem]:[&>*]:justify-center max-[30rem]:[&>*]:whitespace-nowrap"
				>
					<a
						class="main inline-flex min-h-11 items-center gap-[0.45rem] rounded-full border border-accent bg-accent px-[1.1rem] text-sm font-bold text-accent-ink transition-[border-color,transform,translate,scale] duration-150 hover:border-accent active:scale-[0.97] motion-reduce:transition-none"
						href={messageUrl(link)}
						target="_blank"
						rel="noopener noreferrer"
					>
						<IconOpen class="size-4" aria-hidden="true" />{m.vizOpenPost()}
					</a>
					<button
						type="button"
						class="inline-flex min-h-11 items-center gap-[0.45rem] rounded-full border border-line bg-card px-[1.1rem] text-sm font-bold text-strong transition-[border-color,transform,translate,scale] duration-150 hover:border-accent active:scale-[0.97] motion-reduce:transition-none"
						onclick={() => copyText(messageUrl(link), m.nmLinkCopied(), m.toastCopyFailed())}
					>
						<IconCopy class="size-4" aria-hidden="true" />{m.vizCopyLink()}
					</button>
				</div>
			{/if}
			<p class="small text-[0.82rem] leading-[1.5] text-muted max-[30rem]:col-span-full">
				{m.vizFirstNote()}
			</p>
		</div>
	</article>
{:else if !hits.length}
	<article
		class="answer grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-5 gap-y-4 rounded-[1.4rem] border border-line bg-card px-5 py-[1.1rem] motion-safe:animate-[arrive_260ms_ease-out] max-[30rem]:p-[0.9rem]"
	>
		<span
			class="sign grid size-[3.4rem] place-items-center rounded-2xl bg-page-2 text-accent"
			aria-hidden="true"><IconNothing class="size-7" /></span
		>
		<div class="told grid min-w-0 gap-[0.4rem]">
			<h2
				class="text-[clamp(1.25rem,1rem_+_1.4vw,1.75rem)] leading-[1.2] font-extrabold text-balance text-strong [overflow-wrap:anywhere]"
			>
				{m.vizNothing()}
			</h2>
			<p class="text-[0.95rem] leading-[1.5] text-ink">
				{picture ? m.vizNothingText() : m.vizNothingWords()}
			</p>
			{@render wider()}
			{#if !picture}<Examples />{/if}
		</div>
	</article>
{:else if picture}
	<article
		class="answer grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-5 gap-y-4 rounded-[1.4rem] border border-line bg-card px-5 py-[1.1rem] motion-safe:animate-[arrive_260ms_ease-out] max-[30rem]:p-[0.9rem]"
	>
		<span
			class="sign grid size-[3.4rem] place-items-center rounded-2xl bg-page-2 text-accent"
			aria-hidden="true"><IconAlike class="size-7" /></span
		>
		<div class="told grid min-w-0 gap-[0.4rem]">
			<h2
				class="text-[clamp(1.25rem,1rem_+_1.4vw,1.75rem)] leading-[1.2] font-extrabold text-balance text-strong [overflow-wrap:anywhere]"
			>
				{m.vizNoCopy()}
			</h2>
			<p class="text-[0.95rem] leading-[1.5] text-ink">{m.vizNoCopyText()}</p>
			{@render wider()}
		</div>
	</article>
{:else}
	<article
		class="answer slim grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-5 gap-y-4 rounded-[1.4rem] border border-line bg-card px-5 py-[1.1rem] motion-safe:animate-[arrive_260ms_ease-out] max-[30rem]:p-[0.9rem]"
	>
		<span
			class="sign grid size-[3.4rem] place-items-center rounded-2xl bg-page-2 text-accent"
			aria-hidden="true"><IconWords class="size-6" /></span
		>
		<div class="told grid min-w-0 gap-[0.4rem]">
			<h2
				class="text-[clamp(1.25rem,1rem_+_1.4vw,1.75rem)] leading-[1.2] font-extrabold text-balance text-strong [overflow-wrap:anywhere]"
			>
				{m.vizWordsFor({ words: asked.text })}
			</h2>
			{#if period}<p class="text-[0.95rem] leading-[1.5] text-ink">{m.vizBetween(period)}</p>{/if}
		</div>
	</article>
{/if}

<style>
	@keyframes -global-arrive {
		from {
			opacity: 0;
			transform: translateY(8px);
		}
	}
</style>
