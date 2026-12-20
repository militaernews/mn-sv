<script lang="ts">
	import LoadingImage from '#lib/LoadingImage.svelte';
	import IconExternal from '~icons/lucide/external-link';
	import IconChat from '~icons/lucide/message-circle';
	import IconLanguages from '~icons/lucide/languages';
	import IconHistory from '~icons/lucide/history';
	import IconCopy from '~icons/lucide/copy';
	import IconCheck from '~icons/lucide/check';
	import IconChevronLeft from '~icons/lucide/chevron-left';
	import IconChevronRight from '~icons/lucide/chevron-right';

	import { formatDate } from '#lib/viz/util';
	import { messageUrl, primaryLink, type Link, type SearchHit } from '#lib/viz/SearchHit';
	import { displayName as channelDisplayName } from '#lib/newsmix/names.js';
	import { fetchHistory, type Sighting } from '#lib/viz/history';
	import BottomSheet from '#lib/viz/components/BottomSheet.svelte';
	import Button from '#lib/viz/components/ui/Button.svelte';
	import Badge from '#lib/viz/components/ui/Badge.svelte';
	import { similarityTone } from '#lib/viz/components/ui/styles';

	interface Props {
		open: boolean;
		details: SearchHit | null;
		historyAllowed?: boolean;
		/** Position in the result list, for the previous/next controls. */
		index?: number;
		total?: number;
		onPrevious?: () => void;
		onNext?: () => void;
	}

	let {
		open = $bindable(),
		details,
		historyAllowed = false,
		index = 0,
		total = 0,
		onPrevious,
		onNext
	}: Props = $props();
	let history = $state<Sighting[]>([]);
	let historyLoading = $state(false);
	let copied = $state(false);

	$effect(() => {
		history = [];
		if (!open || !historyAllowed || !details?.item_id) return;
		historyLoading = true;
		fetchHistory(details.item_id)
			.then((rows) => (history = rows))
			.finally(() => (historyLoading = false));
	});

	const link = $derived(details ? primaryLink(details) : null);

	// Earliest post of this media in a source channel, and its earliest copy in a
	// backup channel; either can be missing if that side was never indexed.
	const sourceLink: string = $derived(details?.origin ? messageUrl(details.origin) : '');
	const backupLink: string = $derived(details?.backup ? messageUrl(details.backup) : '');

	function handleImageError(event: Event): void {
		const target = event.target as HTMLImageElement;
		if (target) {
			target.onerror = null;
			target.src = '/placeholder.svg';
		}
	}

	async function copyLink() {
		if (!link) return;
		try {
			await navigator.clipboard.writeText(messageUrl(link));
			copied = true;
			setTimeout(() => (copied = false), 1500);
		} catch {
			copied = false;
		}
	}

	/** Stable hue per channel so its initial-avatar keeps a colour across visits. */
	const hueFor = (id: number) => Math.abs(id) % 360;
	/** What to call a channel: its display name (transliterated when needed), else its handle. */
	function displayName(link: Link | Sighting | null): string {
		if (!link) return 'Unknown channel';
		const name = channelDisplayName(link.channel_name ?? '', link.channel_username);
		if (name) return name;
		return link.channel_username ? `@${link.channel_username}` : 'Private channel';
	}
	const initial = (link: Link | Sighting | null) =>
		displayName(link).replace(/^@/, '').charAt(0).toUpperCase() || '#';
	/** Handle (when known), role and date, on one line. */
	const linkMeta = (link: Link): string =>
		[
			link.channel_username && `@${link.channel_username}`,
			details?.origin?.channel_id === link.channel_id ? 'Origin channel' : 'Backup channel',
			formatDate(link.posted_at)
		]
			.filter(Boolean)
			.join(' · ');
	const sightingMeta = (sighting: Sighting): string =>
		[sighting.channel_username && `@${sighting.channel_username}`, formatDate(sighting.posted_at)]
			.filter(Boolean)
			.join(' · ');
	// Avatars that failed to load fall back to the initial, keyed by channel id.
	let brokenAvatars = $state<Record<number, boolean>>({});
</script>

{#snippet channelAvatar(link: Link | Sighting, size: string)}
	{#if link.channel_avatar && !brokenAvatars[link.channel_id]}
		<img
			src={link.channel_avatar}
			alt=""
			class="{size} shrink-0 rounded-full bg-base-300 object-cover"
			loading="lazy"
			onerror={() => (brokenAvatars[link.channel_id] = true)}
		/>
	{:else}
		<span class="avatar-initial {size}" style:--hue={hueFor(link.channel_id)} aria-hidden="true"
			>{initial(link)}</span
		>
	{/if}
{/snippet}

<BottomSheet bind:open title={link ? displayName(link) : 'Search result'}>
	{#if details}
		<div class="space-y-4">
			<div class="flex flex-wrap items-center gap-2">
				<Badge tone={similarityTone(details.score)}>
					{(details.score * 100).toFixed(1)}% match
				</Badge>
				{#if link}
					<span class="text-xs text-base-content/60">{formatDate(link.posted_at)}</span>
				{/if}
				{#if total > 1}
					<div class="ml-auto flex items-center gap-0.5">
						<button
							type="button"
							class="btn btn-circle btn-ghost btn-xs"
							aria-label="Previous result"
							disabled={index <= 0}
							onclick={onPrevious}
						>
							<IconChevronLeft class="size-4" aria-hidden="true" />
						</button>
						<span class="min-w-12 text-center text-xs text-base-content/60 tabular-nums">
							{index + 1} / {total}
						</span>
						<button
							type="button"
							class="btn btn-circle btn-ghost btn-xs"
							aria-label="Next result"
							disabled={index >= total - 1}
							onclick={onNext}
						>
							<IconChevronRight class="size-4" aria-hidden="true" />
						</button>
					</div>
				{/if}
			</div>

			{#if link}
				<div class="flex items-center gap-3 rounded-xl bg-base-200/70 p-3">
					{@render channelAvatar(link, 'size-11 text-base')}
					<div class="min-w-0 flex-1">
						<a
							href="/newsmix/channel/{link.channel_id}"
							class="block truncate font-bold text-primary hover:underline"
							title="Channel data for {displayName(link)}"
						>
							{displayName(link)}
						</a>
						<span class="block truncate text-xs text-base-content/60">
							{linkMeta(link)}
						</span>
					</div>
					<button
						type="button"
						class="btn btn-circle btn-ghost btn-sm"
						aria-label={copied ? 'Link copied' : 'Copy link to post'}
						onclick={copyLink}
					>
						{#if copied}
							<IconCheck class="size-4 text-success" aria-hidden="true" />
						{:else}
							<IconCopy class="size-4" aria-hidden="true" />
						{/if}
					</button>
					<a
						href={messageUrl(link)}
						target="_blank"
						rel="noopener noreferrer"
						aria-label="Open post in {displayName(link)}"
						class="btn btn-circle btn-ghost btn-sm"
					>
						<IconExternal class="size-4" aria-hidden="true" />
					</a>
				</div>
			{/if}

			<div class="overflow-hidden rounded-xl border border-base-300 bg-base-200/50">
				<LoadingImage
					src={details.thumb_url}
					class="h-auto max-h-[50dvh] w-full object-contain"
					alt="Thumbnail from {displayName(link)}"
					onerror={handleImageError}
					block
				/>
			</div>

			{#if historyAllowed}
				<section class="rounded-xl bg-base-200/50 p-3">
					<h3 class="mb-2 flex items-center gap-2 text-sm font-semibold">
						<IconHistory class="size-4" aria-hidden="true" /> Origin & reposts
					</h3>
					{#if historyLoading}
						<div class="flex items-center gap-2 text-xs opacity-60" role="status">
							<span class="loading loading-xs loading-spinner"></span> Loading history…
						</div>
					{:else if history.length === 0}
						<p class="text-xs opacity-60">No channel history available for this image.</p>
					{:else}
						<ol class="origin-flow">
							{#each history as sighting, i (i)}
								{@const role = sighting.is_backup_channel
									? 'backup'
									: i === 0
										? 'origin'
										: 'repost'}
								<li class="flow-step" style="--i: {i}">
									<span class="flow-step-avatar" class:is-origin={role === 'origin'}>
										{@render channelAvatar(sighting, 'size-9 text-xs')}
									</span>
									<div class="min-w-0 flex-1">
										<a
											href={messageUrl(sighting)}
											target="_blank"
											rel="noopener noreferrer"
											class="block truncate text-sm font-semibold text-primary hover:underline"
										>
											{displayName(sighting)}
										</a>
										<span class="block truncate text-[0.7rem] opacity-60">
											{sightingMeta(sighting)}
										</span>
									</div>
									<span
										class="badge shrink-0 badge-xs {role === 'origin'
											? 'badge-success'
											: role === 'backup'
												? 'badge-warning'
												: 'badge-ghost'}"
									>
										{role}
									</span>
								</li>
							{/each}
						</ol>
					{/if}
				</section>
			{/if}
		</div>

		{#if sourceLink || backupLink}
			<div
				class="sticky bottom-0 z-10 -mx-5 mt-4 -mb-[calc(1.25rem+env(safe-area-inset-bottom))] flex flex-wrap gap-2 border-t border-base-300 bg-base-100/95 px-5 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur"
			>
				{#if backupLink}
					<Button
						href={backupLink}
						target="_blank"
						rel="noopener noreferrer"
						variant="subtle"
						icon={IconLanguages}
						grow
					>
						Backup copy
					</Button>
				{/if}
				{#if sourceLink}
					<Button
						href={sourceLink}
						target="_blank"
						rel="noopener noreferrer"
						icon={IconChat}
						iconRight={IconExternal}
						grow
					>
						Original message
					</Button>
				{/if}
			</div>
		{/if}
	{/if}
</BottomSheet>

<style>
	.avatar-initial {
		display: grid;
		place-items: center;
		flex-shrink: 0;
		border-radius: 999px;
		font-weight: 800;
		color: white;
		background: linear-gradient(
			135deg,
			hsl(var(--hue) 70% 45%),
			hsl(calc(var(--hue) + 40) 70% 35%)
		);
		box-shadow: inset 0 0 0 2px rgb(255 255 255 / 0.15);
	}

	/* Origin flow: each sighting as a step, linked by a flowing line. */
	.origin-flow {
		display: flex;
		flex-direction: column;
	}
	.flow-step {
		position: relative;
		display: flex;
		align-items: center;
		gap: 0.6rem;
		padding: 0.3rem 0;
		animation: flow-in 340ms cubic-bezier(0.2, 1.2, 0.4, 1) both;
		animation-delay: calc(var(--i) * 70ms);
	}
	.flow-step:not(:last-child)::before {
		content: '';
		position: absolute;
		left: 1.125rem;
		top: 2.5rem;
		bottom: -0.35rem;
		width: 2px;
		border-radius: 999px;
		background-image: linear-gradient(
			to bottom,
			var(--color-primary) 0 40%,
			transparent 40% 60%,
			var(--color-primary) 60% 100%
		);
		background-size: 100% 10px;
		opacity: 0.55;
		animation: flow-down 1.1s linear infinite;
	}
	.flow-step-avatar {
		flex-shrink: 0;
		border-radius: 999px;
	}
	.flow-step-avatar.is-origin {
		box-shadow: 0 0 0 3px color-mix(in srgb, var(--color-success) 45%, transparent);
	}
	@keyframes flow-in {
		from {
			opacity: 0;
			transform: translateY(-6px) scale(0.97);
		}
	}
	@keyframes flow-down {
		to {
			background-position: 0 10px;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.flow-step,
		.flow-step:not(:last-child)::before {
			animation: none;
		}
	}
</style>
