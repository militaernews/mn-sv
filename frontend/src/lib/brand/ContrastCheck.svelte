<script lang="ts">
	/** Whether a text can be read on a background, and what to take when it cannot. */
	import IconCheck from '~icons/lucide/check';
	import IconSwap from '~icons/lucide/arrow-down-up';
	import IconMap from '~icons/lucide/map';
	import IconX from '~icons/lucide/x';
	import { contrast } from '#lib/chart/colour.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import { adjusted, asRatio, brandColoursOn, ENOUGH } from './palette.js';
	import Swatches from './Swatches.svelte';

	let { text = $bindable(), on = $bindable() }: { text: string; on: string } = $props();

	const ratio = $derived(contrast(text, on));
	const shown = (value: number) => asRatio(value, localeState.value);
	const needs = $derived([
		{ limit: ENOUGH.large, says: m.brandNeedsLarge },
		{ limit: ENOUGH.text, says: m.brandNeedsText },
		{ limit: ENOUGH.textBest, says: m.brandNeedsBest }
	]);
	const closer = $derived(adjusted(text, on));
	const others = $derived(brandColoursOn(on, text).slice(0, 6));

	/** 1 to 21 on a scale where every doubling is equally wide. */
	const along = (value: number) => (Math.log(value) / Math.log(21)) * 100;
</script>

<section aria-labelledby="brand-contrast">
	<h2 id="brand-contrast">{m.brandContrast()}</h2>
	<p class="lead">{m.brandContrastText()}</p>

	<div class="check">
		<div class="sample" style:background-color={on} style:color={text}>
			<p class="big">MilitärNews</p>
			<p class="row"><IconMap class="size-5 shrink-0" aria-hidden="true" />{m.brandTitle()}</p>
			<p>{m.brandText()}</p>
		</div>

		<div class="pick">
			<div>
				<p class="name">{m.brandTextColour()}</p>
				<Swatches value={text} label={m.brandTextColour()} onpick={(hex) => (text = hex)} />
			</div>
			<button type="button" class="turn" onclick={() => ([text, on] = [on, text])}>
				<IconSwap class="size-4" aria-hidden="true" />{m.brandSwap()}
			</button>
			<div>
				<p class="name">{m.brandBackground()}</p>
				<Swatches value={on} label={m.brandBackground()} onpick={(hex) => (on = hex)} />
			</div>
		</div>

		<div class="answer">
			<p class="ratio" aria-live="polite"><b>{shown(ratio)}</b> : 1</p>
			<div class="scale" aria-hidden="true">
				{#each needs as { limit } (limit)}
					<i class={ratio >= limit ? 'is-met' : ''} style:left="{along(limit)}%"></i>
				{/each}
				<span style:transform="translateX({along(ratio)}cqw)"></span>
			</div>
			<ul class="needs">
				{#each needs as { limit, says } (limit)}
					{const met = $derived(ratio >= limit)}
					<li class={met ? 'is-met' : ''}>
						{#if met}<IconCheck class="size-4.5" aria-hidden="true" />
						{:else}<IconX class="size-4.5" aria-hidden="true" />{/if}
						<span>{says({ limit: shown(limit) })}</span>
						<b>{met ? m.brandEnough() : m.brandTooLittle()}</b>
					</li>
				{/each}
			</ul>

			{#if closer}
				<p class="name mt-4">{m.brandCloser()}</p>
				<div class="take">
					<button type="button" onclick={() => (text = closer)}>
						<i style:background-color={closer}></i>{closer}
						<small>{shown(contrast(closer, on))} : 1</small>
					</button>
				</div>
			{/if}
			<p class="name mt-4">{m.brandOthers()}</p>
			{#if others.length}
				<div class="take">
					{#each others as hex (hex)}
						<button type="button" onclick={() => (text = hex)}>
							<i style:background-color={hex}></i>{hex}
							<small>{shown(contrast(hex, on))} : 1</small>
						</button>
					{/each}
				</div>
			{:else}
				<p class="none">{m.brandOthersNone()}</p>
			{/if}
		</div>
	</div>
</section>

<style>
	.check {
		display: grid;
		gap: 1.25rem;
		margin-top: 1rem;
		border: 1px solid var(--line);
		border-radius: 1.4rem;
		background: var(--card);
		padding: 0.75rem;
	}
	.sample {
		border: 1px solid var(--line);
		border-radius: 1rem;
		padding: 1.25rem;
		forced-color-adjust: none;
		transition:
			background-color 200ms ease,
			color 200ms ease;
	}
	.sample .big {
		font-size: 1.75rem;
		font-weight: 800;
		line-height: 1.2;
	}
	.sample .row {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		margin-block: 0.5rem 0.35rem;
		font-weight: 700;
	}
	.pick,
	.answer {
		min-width: 0;
		padding-inline: 0.35rem;
	}
	.name {
		font-size: 0.85rem;
		font-weight: 700;
	}
	.turn {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.45rem;
		margin-block: 0.4rem;
		border-radius: 0.5rem;
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--accent);
	}
	.turn:hover {
		text-decoration: underline;
		text-underline-offset: 0.2em;
	}
	.ratio {
		font-size: 1.4rem;
		font-weight: 700;
		line-height: 1;
		font-variant-numeric: tabular-nums;
		color: var(--muted);
	}
	.ratio b {
		font-size: 3rem;
		font-weight: 800;
		letter-spacing: -0.02em;
		color: var(--strong);
	}
	.scale {
		position: relative;
		container-type: inline-size;
		height: 0.5rem;
		margin: 0.9rem 0.6rem 1rem;
		border-radius: 999px;
		background: color-mix(in srgb, var(--muted) 30%, transparent);
	}
	.scale i {
		position: absolute;
		top: -0.25rem;
		width: 3px;
		height: 1rem;
		margin-left: -1.5px;
		border-radius: 999px;
		background: var(--muted);
	}
	.scale i.is-met {
		background: var(--color-success);
	}
	.scale span {
		position: absolute;
		top: -0.35rem;
		left: -0.6rem;
		width: 1.2rem;
		height: 1.2rem;
		border: 3px solid var(--card);
		border-radius: 50%;
		background: var(--accent);
		box-shadow: 0 0 0 1px var(--accent);
		transition: transform 220ms ease-out;
	}
	.needs {
		display: grid;
	}
	.needs li {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		border-top: 1px solid var(--line);
		padding-block: 0.6rem;
		font-size: 0.9rem;
	}
	.needs li:first-child {
		border-top: 0;
	}
	.needs li :global(svg) {
		flex: none;
		color: var(--color-error);
	}
	.needs li.is-met :global(svg) {
		color: var(--color-success);
	}
	.needs b {
		margin-left: auto;
		white-space: nowrap;
		color: var(--strong);
	}
	.take {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin-top: 0.4rem;
	}
	.take button {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.5rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		padding-inline: 0.4rem 0.9rem;
		font-family: ui-monospace, monospace;
		font-size: 0.85rem;
		transition:
			border-color 150ms ease,
			transform 150ms ease;
	}
	.take button:hover {
		border-color: var(--accent);
	}
	.take button:active {
		transform: scale(0.97);
	}
	.take i {
		width: 1.9rem;
		height: 1.9rem;
		border: 1px solid color-mix(in srgb, var(--muted) 60%, transparent);
		border-radius: 50%;
		forced-color-adjust: none;
	}
	.take small {
		white-space: nowrap;
		font-variant-numeric: tabular-nums;
		color: var(--muted);
	}
	.none {
		margin-top: 0.3rem;
		font-size: 0.9rem;
		color: var(--muted);
	}
	.turn:focus-visible,
	.take button:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	@media (min-width: 720px) {
		.check {
			grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr);
			grid-template-rows: auto 1fr;
			column-gap: 1.75rem;
			padding: 1rem;
		}
		.answer {
			grid-row: 1 / span 2;
			grid-column: 2;
			padding-top: 0.75rem;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.sample,
		.scale span,
		.take button {
			transition: none;
		}
	}
</style>
