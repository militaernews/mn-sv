<script lang="ts">
	import LoadingImage from '#lib/LoadingImage.svelte';
	import IconExternal from '~icons/lucide/external-link';
	import IconChat from '~icons/lucide/message-circle';
	import IconLanguages from '~icons/lucide/languages';
	import IconDatabase from '~icons/lucide/database';
	import IconHistory from '~icons/lucide/history';

	import { formatDate } from '#lib/viz/util';
	import {
		channelLabel,
		messageUrl,
		primaryLink,
		type Link,
		type SearchHit
	} from '#lib/viz/SearchHit';
	import { fetchHistory, type Sighting } from '#lib/viz/history';
	import BottomSheet from '#lib/viz/components/BottomSheet.svelte';
	import Button from '#lib/viz/components/ui/Button.svelte';
	import Badge from '#lib/viz/components/ui/Badge.svelte';
	import { similarityTone } from '#lib/viz/components/ui/styles';

	interface Props {
		open: boolean;
		details: SearchHit | null;
		historyAllowed?: boolean;
	}

	let { open = $bindable(), details, historyAllowed = false }: Props = $props();
	let history = $state<Sighting[]>([]);
	let historyLoading = $state(false);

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

	// mix-sv is the companion admin tool that holds full source/channel metadata.
	const channelLink: string = $derived(
		details?.origin ? `/newsmix/channel/${details.origin.channel_id}` : ''
	);

	function handleImageError(event: Event): void {
		const target = event.target as HTMLImageElement;
		if (target) {
			target.onerror = null;
			target.src = '/placeholder.svg';
		}
	}

	/** Stable hue per channel so its initial-avatar keeps a colour across visits. */
	const hueFor = (id: number) => Math.abs(id) % 360;
	const initial = (link: Link | null) =>
		link?.channel_username?.replace(/^@/, '')?.charAt(0).toUpperCase() || '#';
</script>

<BottomSheet bind:open title={channelLabel(link)}>
	{#if details}
		<div class="space-y-4">
			<div class="flex flex-wrap items-center gap-2">
				<Badge tone={similarityTone(details.score)}>
					{(details.score * 100).toFixed(1)}% match
				</Badge>
				{#if link}
					<span class="text-xs text-base-content/60">{formatDate(link.posted_at)}</span>
				{/if}
			</div>

			{#if link}
				<div class="flex items-center gap-3 rounded-xl bg-base-200/70 p-3">
					<span class="avatar-initial" style:--hue={hueFor(link.channel_id)} aria-hidden="true"
						>{initial(link)}</span
					>
					<div class="min-w-0 flex-1">
						<a
							href={messageUrl(link)}
							target="_blank"
							rel="noopener noreferrer"
							class="block truncate font-bold text-primary hover:underline"
						>
							{channelLabel(link)}
						</a>
						<span class="text-xs text-base-content/60">
							{details.origin?.channel_id === link.channel_id ? 'Origin channel' : 'Backup channel'} ·
							{formatDate(link.posted_at)}
						</span>
					</div>
					<a
						href={messageUrl(link)}
						target="_blank"
						rel="noopener noreferrer"
						aria-label="Open post in {channelLabel(link)}"
						class="btn btn-circle btn-ghost btn-sm"
					>
						<IconExternal class="size-4" aria-hidden="true" />
					</a>
				</div>
			{/if}

			<div class="overflow-hidden panel-muted">
				<LoadingImage
					src={details.thumb_url}
					class="h-auto max-h-[50vh] w-full object-contain"
					alt="Thumbnail from {channelLabel(link)}"
					onerror={handleImageError}
					block
				/>
			</div>

			{#if historyAllowed}
				<section class="panel-muted p-3">
					<h3 class="mb-2 flex items-center gap-2 text-sm font-semibold">
						<IconHistory class="size-4" aria-hidden="true" /> Origin & reposts
					</h3>
					{#if historyLoading}
						<p class="text-xs opacity-60">Loading history…</p>
					{:else if history.length === 0}
						<p class="text-xs opacity-60">No channel history available for this image.</p>
					{:else}
						<ol class="space-y-2">
							{#each history as sighting, index}
								<li class="flex items-start gap-2 text-xs">
									<span
										class="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-primary/20 text-[10px] font-bold text-primary"
									>
										{index + 1}
									</span>
									<div class="min-w-0">
										<a
											href={messageUrl(sighting)}
											target="_blank"
											rel="noopener noreferrer"
											class="font-semibold text-primary hover:underline"
										>
											{channelLabel(sighting)}
										</a>
										<span class="opacity-60">
											· {formatDate(sighting.posted_at)}
											· {sighting.is_backup_channel ? 'backup' : index === 0 ? 'origin' : 'repost'}
										</span>
									</div>
								</li>
							{/each}
						</ol>
					{/if}
				</section>
			{/if}

			<div class="flex flex-wrap gap-3">
				{#if sourceLink}
					<Button
						href={sourceLink}
						target="_blank"
						rel="noopener noreferrer"
						variant="secondary"
						icon={IconChat}
						iconRight={IconExternal}
						grow
					>
						Original Message
					</Button>
				{/if}

				{#if backupLink}
					<Button
						href={backupLink}
						target="_blank"
						rel="noopener noreferrer"
						variant="subtle"
						icon={IconLanguages}
						iconRight={IconExternal}
						grow
					>
						Backup
					</Button>
				{/if}

				{#if channelLink}
					<Button
						href={channelLink}
						target="_blank"
						rel="noopener noreferrer"
						variant="subtle"
						icon={IconDatabase}
						iconRight={IconExternal}
						grow
					>
						Channel Data
					</Button>
				{/if}
			</div>
		</div>
	{/if}
</BottomSheet>

<style>
	.avatar-initial {
		display: grid;
		place-items: center;
		width: 2.75rem;
		height: 2.75rem;
		flex-shrink: 0;
		border-radius: 999px;
		font-weight: 800;
		font-size: 1.05rem;
		color: white;
		background: linear-gradient(
			135deg,
			hsl(var(--hue) 70% 45%),
			hsl(calc(var(--hue) + 40) 70% 35%)
		);
		box-shadow: inset 0 0 0 2px rgb(255 255 255 / 0.15);
	}
</style>
