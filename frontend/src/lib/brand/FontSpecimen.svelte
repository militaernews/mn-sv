<script lang="ts">
	/** The two fonts with the reader's own words, and which letters each of them lacks. */
	import IconCheck from '~icons/lucide/check';
	import IconDownload from '~icons/lucide/download';
	import IconAlert from '~icons/lucide/triangle-alert';
	import { m } from '#lib/paraglide/messages.js';
	import type { FontId } from './draft.js';
	import { FONT_NAMES } from './names.js';
	import type { Studio } from './studio.svelte.js';

	let { studio }: { studio: Studio } = $props();

	const EXAMPLE = 'MilitärNews 2026';
	let sample = $state(EXAMPLE);
	const words = $derived(sample.trim() ? sample : EXAMPLE);

	const FACES: { id: FontId; family: string; use: () => string; file?: string }[] = [
		{
			id: 'blackout',
			family: "'BlackedOut'",
			use: m.brandFontBlackoutUse,
			file: '/brand/BlackedOut-Regular.otf'
		},
		{ id: 'hp', family: "'HP Simplified'", use: m.brandFontHpUse }
	];
</script>

<section aria-labelledby="brand-fonts">
	<h2 id="brand-fonts">{m.brandFonts()}</h2>
	<p>{m.brandFontsText()}</p>

	<label class="mt-[0.9rem] block max-w-[28rem] text-[0.85rem] font-bold">
		{m.brandFontSample()}
		<input
			type="text"
			class="mt-[0.3rem] block min-h-12 w-full rounded-[0.9rem] border border-line bg-card px-4 text-base font-medium focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-accent"
			maxlength="60"
			autocomplete="off"
			bind:value={sample}
		/>
	</label>

	<ul class="mt-[0.9rem] grid gap-[0.9rem] min-[720px]:grid-cols-2">
		{#each FACES as { id, family, use, file } (id)}
			{const missing = $derived(studio.missingIn(id, words))}
			<li class="flex min-w-0 flex-col rounded-[1.25rem] border border-line bg-card p-5">
				<p
					class="text-[clamp(1.9rem,7vw,2.9rem)] leading-[1.15] [overflow-wrap:anywhere] text-strong"
					style:font-family="{family}, 'Noto Sans', sans-serif"
				>
					{words}
				</p>
				<div class="mt-auto pt-4">
					<h3 class="font-extrabold">{FONT_NAMES[id]}</h3>
					<p class="text-sm text-muted">{use()}</p>
				</div>
				<div
					class="mt-[0.35rem] flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-0 text-sm"
				>
					{#if studio.faces[id]}
						<p class="flex items-center gap-[0.45rem]" aria-live="polite">
							{#if missing.length}
								<IconAlert class="size-4 shrink-0 text-warning" aria-hidden="true" />
								{m.brandFontHasNot({ letters: missing.join(' ') })}
							{:else}
								<IconCheck class="size-4 shrink-0 text-success" aria-hidden="true" />
								{m.brandFontHasAll()}
							{/if}
						</p>
					{/if}
					{#if file}
						<a
							class="inline-flex min-h-11 items-center gap-[0.45rem] rounded-lg font-bold text-accent hover:underline hover:underline-offset-[0.2em] focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-accent"
							href={file}
							download
						>
							<IconDownload class="size-4" aria-hidden="true" />{m.brandFontDownload()}
						</a>
					{/if}
				</div>
			</li>
		{/each}
	</ul>
</section>
