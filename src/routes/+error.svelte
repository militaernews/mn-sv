<script lang="ts">
	import { page } from '$app/state';
	import IconHouse from '~icons/lucide/house';
	import IconRotateCcw from '~icons/lucide/rotate-ccw';
	import ErrorArt from '#lib/ErrorArt.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';

	const s = (key: string) =>
		(m as unknown as Record<string, (() => string) | undefined>)[key]?.() ?? '';
	const lost = $derived(page.status === 404);
	const raw = $derived(page.error?.message ?? '');
	const ref = $derived(raw.match(/ref ([a-z0-9]+)/)?.[1] ?? '');
</script>

<svelte:head><title>{page.status} · MilitärNews</title></svelte:head>

{#key localeState.value}
	<main
		class="mx-auto flex min-h-dvh max-w-xl flex-col items-center justify-center gap-6 px-4 py-10"
	>
		<div
			class="w-full rotate-[-1.5deg] overflow-hidden rounded-[18px_10px_16px_8px] border-2 border-[var(--strong)] bg-[var(--card)] shadow-[6px_6px_0_var(--strong)]"
		>
			<ErrorArt {lost} />
		</div>

		<div class="flex flex-col items-center gap-2 text-center">
			<span
				class="rotate-2 rounded-[12px_6px_14px_8px] border-2 border-[var(--strong)] bg-[var(--accent-soft)] px-3 py-1 font-display text-lg font-bold text-[var(--accent)]"
			>
				{page.status}
			</span>
			<h1 class="font-display text-3xl font-extrabold text-[var(--strong)] sm:text-4xl">
				{lost ? s('errorNotFoundTitle') : s('errorBrokenTitle')}
			</h1>
			<p class="text-base text-[var(--muted)]">
				{lost ? s('errorNotFoundBody') : s('errorBrokenBody')}
			</p>
			{#if ref}
				<p class="text-xs text-[var(--muted)]">{s('errorRef')}: <code>{ref}</code></p>
			{/if}
		</div>

		<div class="flex flex-wrap justify-center gap-3">
			<a
				href="/"
				class="inline-flex items-center gap-2 rounded-[14px_6px_12px_8px] border-2 border-[var(--strong)] bg-[var(--accent)] px-5 py-2 font-display font-bold text-[var(--accent-ink)] shadow-[4px_4px_0_var(--strong)] transition hover:-translate-y-0.5"
			>
				<IconHouse class="size-5" aria-hidden="true" />
				{s('errorHome')}
			</a>
			{#if !lost}
				<button
					type="button"
					onclick={() => location.reload()}
					class="inline-flex items-center gap-2 rounded-[14px_6px_12px_8px] border-2 border-[var(--strong)] bg-[var(--card)] px-5 py-2 font-display font-bold text-[var(--strong)] shadow-[4px_4px_0_var(--strong)] transition hover:-translate-y-0.5"
				>
					<IconRotateCcw class="size-5" aria-hidden="true" />
					{s('errorRetry')}
				</button>
			{/if}
		</div>
	</main>
{/key}
