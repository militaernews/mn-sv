<script lang="ts">
	import LoadingImage from '#lib/LoadingImage.svelte';
	import { formatDate } from '#lib/viz/util';
	import { channelLabel, primaryLink, type SearchHit } from '#lib/viz/SearchHit';
	import Badge from '#lib/viz/components/ui/Badge.svelte';
	import { similarityTone } from '#lib/viz/components/ui/styles';
	import IconArrowUpRight from '~icons/lucide/arrow-up-right';

	interface Props {
		result: SearchHit;
		onclick: () => void;
		class?: string;
	}

	let { result, onclick, class: className = '' }: Props = $props();

	const link = $derived(primaryLink(result));
	const percent = $derived(Math.round(result.score * 100));

	function handleImageError(event: Event): void {
		const target = event.target as HTMLImageElement;
		if (target) {
			target.onerror = null;
			target.src = '/placeholder.svg';
		}
	}
</script>

<article
	class="group relative flex flex-col overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--card)] transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-[0_10px_30px_-12px_var(--ring)] {className}"
>
	<div class="relative aspect-square overflow-hidden bg-[var(--bg-2)]">
		<LoadingImage
			src={result.thumb_url}
			class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
			alt="Search result from {channelLabel(link)}"
			loading="lazy"
			block
			onerror={handleImageError}
		/>
		<div class="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between p-2">
			{#if link}
				<span
					class="rounded-full bg-black/55 px-2 py-0.5 text-[0.65rem] font-semibold text-white backdrop-blur-sm"
				>
					#{link.message_id}
				</span>
			{/if}
			<Badge tone={similarityTone(result.score)} size="xs">{percent}%</Badge>
		</div>
	</div>

	<div class="flex flex-col gap-1 p-3">
		<h3
			class="truncate text-sm font-semibold text-[var(--ink)] transition-colors group-hover:text-primary"
		>
			{channelLabel(link)}
		</h3>
		<div class="flex items-center justify-between gap-2 text-xs text-[var(--muted)]">
			{#if link}
				<time datetime={link.posted_at}>{formatDate(link.posted_at)}</time>
			{:else}
				<span>No post recorded</span>
			{/if}
			<IconArrowUpRight
				class="size-3.5 shrink-0 opacity-0 transition-opacity group-hover:opacity-70"
				aria-hidden="true"
			/>
		</div>
	</div>

	<!-- The whole card opens the details: a real button over the content keeps
	     click, Enter/Space and the focus ring while the card stays a plain article. -->
	<button
		type="button"
		class="absolute inset-0 z-10 cursor-pointer rounded-2xl focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset focus-visible:outline-none"
		aria-label="Open result from {channelLabel(link)}{link
			? `, ${formatDate(link.posted_at)}`
			: ''}, {percent}% match"
		{onclick}
	></button>
</article>
