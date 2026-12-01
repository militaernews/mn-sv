<script lang="ts">
	/** Shared header for the small team tools (socmed, fwd): logo, title, one-line
	 * purpose and the primary actions right next to it. */
	import type { Snippet } from 'svelte';
	import LoadingImage from '#lib/LoadingImage.svelte';

	interface Props {
		image: string;
		eyebrow?: string;
		title: string;
		purpose: string;
		note?: string;
		children?: Snippet;
	}
	let { image, eyebrow, title, purpose, note, children }: Props = $props();
</script>

<header class="overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--card)] shadow-sm">
	<div class="about-ribbon h-1.5 w-full" aria-hidden="true"></div>
	<div class="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:gap-5 sm:p-6">
		<LoadingImage
			src={image}
			alt=""
			width="64"
			height="64"
			loading="eager"
			class="size-14 shrink-0 rounded-full sm:size-16"
		/>
		<div class="min-w-0 flex-1">
			{#if eyebrow}
				<p class="text-[0.7rem] font-bold tracking-widest text-[var(--accent)] uppercase">
					{eyebrow}
				</p>
			{/if}
			<h1
				class="text-2xl font-extrabold tracking-tight break-words text-[var(--strong)] sm:text-3xl"
			>
				{title}
			</h1>
			<p class="mt-1 max-w-2xl text-sm leading-relaxed text-[var(--muted)] sm:text-base">
				{purpose}
			</p>
			{#if note}
				<p class="mt-1 text-xs text-[var(--muted)]">{note}</p>
			{/if}
		</div>
		{#if children}
			<div class="flex shrink-0 flex-wrap gap-2">{@render children()}</div>
		{/if}
	</div>
</header>
