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
	<figure
		class="mt-4 rounded-[1.25rem] border border-line bg-card p-5 max-[40rem]:p-4 motion-safe:animate-[turn-in_200ms_ease-out]"
	>
		<h3 lang="en" class="text-[1.05rem] leading-[1.3] font-extrabold text-strong">
			{figure.title}
		</h3>
		<p class="mt-[0.15rem] mb-4 text-[0.85rem] text-muted" lang="en">
			{figure.measure}{figure.unit ? `, ${figure.unit}` : ''}
		</p>
		{#if figure.kind === 'lines'}
			<FigureLines {figure} {locale} />
			<details>
				<summary
					class="mt-1 w-fit min-h-11 content-center cursor-pointer text-[0.85rem] font-bold text-strong"
					>{m.researchValues()}</summary
				>
				<div class="overflow-x-auto">
					<table class="w-full text-[0.85rem] tabular-nums [&_thead>tr>*]:border-t-0" lang="en">
						<thead>
							<tr>
								<td
									class="border-t border-line px-[0.6rem] py-[0.45rem] text-right whitespace-nowrap"
								></td>
								{#each figure.series as series (series.name)}<th
										scope="col"
										class="border-t border-line px-[0.6rem] py-[0.45rem] text-right font-bold whitespace-nowrap text-strong"
										>{series.name}</th
									>{/each}
							</tr>
						</thead>
						<tbody>
							{#each figure.labels as label, i (label)}
								<tr>
									<th
										scope="row"
										class="border-t border-line px-[0.6rem] py-[0.45rem] text-left font-bold whitespace-nowrap text-strong"
										>{label}</th
									>
									{#each figure.series as series (series.name)}
										<td
											class="border-t border-line px-[0.6rem] py-[0.45rem] text-right whitespace-nowrap"
											>{written(figure, series.values[i], locale)}</td
										>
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
		<figcaption
			lang="en"
			class="mt-4 border-t border-line pt-[0.9rem] text-[0.85rem] leading-[1.6] text-ink"
		>
			{figure.caption}
		</figcaption>
		<div class="mt-[0.9rem] flex flex-wrap gap-2">
			<a
				href={pdfAt(file, page)}
				target="_blank"
				rel="noopener"
				class="inline-flex min-h-11 items-center gap-2 rounded-full border border-line px-4 text-[0.85rem] font-bold text-strong transition-colors duration-150 hover:border-accent motion-reduce:transition-none"
			>
				<IconFileText class="size-4" aria-hidden="true" />
				{page ? m.researchPlacePage({ place: `Figure ${figure.n}`, page }) : `Figure ${figure.n}`}
			</a>
			<button
				type="button"
				class="inline-flex min-h-11 items-center gap-2 rounded-full border border-line px-4 text-[0.85rem] font-bold text-strong transition-colors duration-150 hover:border-accent motion-reduce:transition-none"
				onclick={() => copyText(figureTable(figure), m.researchValuesCopied(), m.toastCopyFailed())}
			>
				<IconCopy class="size-4" aria-hidden="true" />
				{m.researchValuesCopy()}
			</button>
		</div>
		{#if about.length}
			<div class="mt-4">
				<h4 class="text-[0.8rem] font-bold text-muted">{m.researchFigureSays()}</h4>
				<ul>
					{#each about as finding (finding.n)}
						<li>
							<a
								href="#{findingId(finding.n)}"
								class="flex min-h-11 items-center gap-3 rounded-[0.6rem] py-1 text-[0.9rem] leading-[1.35] font-semibold text-strong hover:text-accent"
								onclick={(event) => {
									event.preventDefault();
									onfinding(finding.n);
								}}
							>
								<span class="min-w-[1.4rem] text-muted tabular-nums">{finding.n}</span>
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
	@keyframes -global-turn-in {
		from {
			opacity: 0;
		}
	}
</style>
