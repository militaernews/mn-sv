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
	<p class="lead">{m.brandFontsText()}</p>

	<label>
		{m.brandFontSample()}
		<input type="text" maxlength="60" autocomplete="off" bind:value={sample} />
	</label>

	<ul>
		{#each FACES as { id, family, use, file } (id)}
			{const missing = $derived(studio.missingIn(id, words))}
			<li>
				<p class="words" style:font-family="{family}, 'Noto Sans', sans-serif">{words}</p>
				<div class="about">
					<h3>{FONT_NAMES[id]}</h3>
					<p>{use()}</p>
				</div>
				<div class="foot">
					{#if studio.faces[id]}
						<p class={['has', missing.length && 'is-short']} aria-live="polite">
							{#if missing.length}
								<IconAlert class="size-4 shrink-0" aria-hidden="true" />
								{m.brandFontHasNot({ letters: missing.join(' ') })}
							{:else}
								<IconCheck class="size-4 shrink-0" aria-hidden="true" />
								{m.brandFontHasAll()}
							{/if}
						</p>
					{/if}
					{#if file}
						<a href={file} download>
							<IconDownload class="size-4" aria-hidden="true" />{m.brandFontDownload()}
						</a>
					{/if}
				</div>
			</li>
		{/each}
	</ul>
</section>

<style>
	label {
		display: block;
		max-width: 28rem;
		margin-top: 0.9rem;
		font-size: 0.85rem;
		font-weight: 700;
	}
	input {
		display: block;
		width: 100%;
		min-height: 3rem;
		margin-top: 0.3rem;
		border: 1px solid var(--line);
		border-radius: 0.9rem;
		background: var(--card);
		padding-inline: 1rem;
		font-size: 1rem;
		font-weight: 500;
	}
	ul {
		display: grid;
		gap: 0.9rem;
		margin-top: 0.9rem;
	}
	li {
		display: flex;
		min-width: 0;
		flex-direction: column;
		border: 1px solid var(--line);
		border-radius: 1.25rem;
		background: var(--card);
		padding: 1.25rem;
	}
	.words {
		font-size: clamp(1.9rem, 7vw, 2.9rem);
		line-height: 1.15;
		overflow-wrap: anywhere;
		color: var(--strong);
	}
	.about {
		margin-top: auto;
		padding-top: 1rem;
	}
	h3 {
		font-weight: 800;
	}
	.about p {
		font-size: 0.875rem;
		color: var(--muted);
	}
	.foot {
		display: flex;
		min-height: 2.75rem;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0 1rem;
		margin-top: 0.35rem;
		font-size: 0.875rem;
	}
	.has {
		display: flex;
		align-items: center;
		gap: 0.45rem;
	}
	.has :global(svg) {
		color: var(--color-success);
	}
	.has.is-short :global(svg) {
		color: var(--color-warning);
	}
	a {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.45rem;
		border-radius: 0.5rem;
		font-weight: 700;
		color: var(--accent);
	}
	a:hover {
		text-decoration: underline;
		text-underline-offset: 0.2em;
	}
	input:focus-visible,
	a:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	@media (min-width: 720px) {
		ul {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
</style>
