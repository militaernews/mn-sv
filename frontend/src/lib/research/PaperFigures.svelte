<script lang="ts">
	/** The data figures of a paper, one at a time, large enough to read every value off. */
	import IconCopy from '~icons/lucide/copy';
	import IconFileText from '~icons/lucide/file-text';
	import FilterChips from '../FilterChips.svelte';
	import { m } from '../paraglide/messages.js';
	import type { PaperOutline } from '../server/content/pdfOutline.js';
	import { copyText } from '../toast.svelte.js';
	import FigureBars from './FigureBars.svelte';
	import FigureLines from './FigureLines.svelte';
	import FigurePairs from './FigurePairs.svelte';
	import { figureTable, written, type PaperFigure } from './figures.js';
	import { findingId, findingsOnFigure, type Finding } from './findings.js';
	import { pdfAt } from './places.js';

	let {
		figures,
		n = $bindable(),
		findings,
		outline,
		file,
		locale,
		onfinding
	}: {
		figures: readonly PaperFigure[];
		/** Number of the figure that is shown, as printed. */
		n: number;
		findings: readonly Finding[];
		outline: PaperOutline;
		file: string;
		locale: string;
		onfinding: (n: number) => void;
	} = $props();

	const figure = $derived(figures.find((entry) => entry.n === n) ?? figures[0]);
	const page = $derived(outline.figures[figure.n - 1]);
	const about = $derived(findingsOnFigure(findings, figure.n));
</script>

<FilterChips
	small
	label={m.researchFigures()}
	options={figures.map((entry) => ({ id: String(entry.n), label: entry.title }))}
	value={String(figure.n)}
	onpick={(id) => (n = Number(id))}
/>

{#key figure}
	<figure>
		<h3 lang="en">{figure.title}</h3>
		<p class="measure" lang="en">{figure.measure}{figure.unit ? `, ${figure.unit}` : ''}</p>
		{#if figure.kind === 'lines'}
			<FigureLines {figure} {locale} />
			<details>
				<summary>{m.researchValues()}</summary>
				<div class="overflow-x-auto">
					<table lang="en">
						<thead>
							<tr>
								<td></td>
								{#each figure.series as series (series.name)}<th scope="col">{series.name}</th
									>{/each}
							</tr>
						</thead>
						<tbody>
							{#each figure.labels as label, i (label)}
								<tr>
									<th scope="row">{label}</th>
									{#each figure.series as series (series.name)}
										<td>{written(figure, series.values[i], locale)}</td>
									{/each}
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			</details>
		{:else if figure.kind === 'pairs'}
			<FigurePairs {figure} {locale} />
		{:else}
			<FigureBars {figure} {locale} />
		{/if}
		<figcaption lang="en">{figure.caption}</figcaption>
		<div class="acts">
			<a href={pdfAt(file, page)} target="_blank" rel="noopener">
				<IconFileText class="size-4" aria-hidden="true" />
				{page ? m.researchPlacePage({ place: `Figure ${figure.n}`, page }) : `Figure ${figure.n}`}
			</a>
			<button
				type="button"
				onclick={() => copyText(figureTable(figure), m.researchValuesCopied(), m.toastCopyFailed())}
			>
				<IconCopy class="size-4" aria-hidden="true" />
				{m.researchValuesCopy()}
			</button>
		</div>
		{#if about.length}
			<div class="about">
				<h4>{m.researchFigureSays()}</h4>
				<ul>
					{#each about as finding (finding.n)}
						<li>
							<a
								href="#{findingId(finding.n)}"
								onclick={(event) => {
									event.preventDefault();
									onfinding(finding.n);
								}}
							>
								<span class="tabular-nums">{finding.n}</span>
								<span lang="en">{finding.title}</span>
							</a>
						</li>
					{/each}
				</ul>
			</div>
		{/if}
	</figure>
{/key}

<style>
	figure {
		margin-top: 1rem;
		border: 1px solid var(--line);
		border-radius: 1.25rem;
		background: var(--card);
		padding: 1.25rem;
	}
	h3 {
		font-size: 1.05rem;
		font-weight: 800;
		line-height: 1.3;
		color: var(--strong);
	}
	.measure {
		margin: 0.15rem 0 1rem;
		font-size: 0.85rem;
		color: var(--muted);
	}
	figcaption {
		margin-top: 1rem;
		border-top: 1px solid var(--line);
		padding-top: 0.9rem;
		font-size: 0.85rem;
		line-height: 1.6;
		color: var(--ink);
	}
	.acts {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin-top: 0.9rem;
	}
	.acts > * {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.5rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		padding-inline: 1rem;
		font-size: 0.85rem;
		font-weight: 700;
		color: var(--strong);
		transition: border-color 150ms ease;
	}
	.acts > *:hover {
		border-color: var(--accent);
	}
	.about {
		margin-top: 1rem;
	}
	h4 {
		font-size: 0.8rem;
		font-weight: 700;
		color: var(--muted);
	}
	.about a {
		display: flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.75rem;
		border-radius: 0.6rem;
		padding-block: 0.25rem;
		font-size: 0.9rem;
		font-weight: 600;
		line-height: 1.35;
		color: var(--strong);
	}
	.about a > span:first-child {
		min-width: 1.4rem;
		color: var(--muted);
	}
	.about a:hover {
		color: var(--accent);
	}
	summary {
		width: fit-content;
		min-height: 2.75rem;
		margin-top: 0.25rem;
		align-content: center;
		font-size: 0.85rem;
		font-weight: 700;
		color: var(--strong);
		cursor: pointer;
	}
	table {
		width: 100%;
		font-size: 0.85rem;
		font-variant-numeric: tabular-nums;
	}
	th,
	td {
		border-top: 1px solid var(--line);
		padding: 0.45rem 0.6rem;
		text-align: right;
		white-space: nowrap;
	}
	thead > tr > * {
		border-top: 0;
	}
	th {
		font-weight: 700;
		color: var(--strong);
	}
	th[scope='row'] {
		text-align: left;
	}
	@media (max-width: 40rem) {
		figure {
			padding: 1rem;
		}
	}
	@media (prefers-reduced-motion: no-preference) {
		figure {
			animation: turn-in 200ms ease-out;
		}
	}
	@keyframes turn-in {
		from {
			opacity: 0;
		}
	}
</style>
