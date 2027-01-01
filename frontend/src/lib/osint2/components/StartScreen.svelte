<script lang="ts">
	/** Where a case begins: from the worked example, from a text, from nothing, or from a file. */
	import { m } from '#lib/paraglide/messages.js';
	import IconText from '~icons/lucide/clipboard-paste';
	import IconPlay from '~icons/lucide/play';
	import IconPlus from '~icons/lucide/plus';
	import IconUpload from '~icons/lucide/upload';
	import { EXAMPLE_FROM, EXAMPLE_TO, exampleSeed, previewOf } from '../example.js';
	import { findProofPath } from '../graph.js';
	import { osint } from '../state.svelte.js';
	import { extractFindings } from '../transforms.js';
	import { ENTITY_COLORS } from '../types.js';
	import { entityTypeLabel } from '../wording.js';
	import GraphCanvas from './GraphCanvas.svelte';

	let { onstarted, onimport }: { onstarted: () => void; onimport: () => void } = $props();

	const seed = $derived(
		exampleSeed({
			name: m.osintExampleName(),
			company: m.osintExampleCompany(),
			bridge: m.osintExampleBridge(),
			photo: m.osintExamplePhoto(),
			accountNote: m.osintExampleAccountNote(),
			mailNote: m.osintExampleMailNote(),
			companyNote: m.osintExampleCompanyNote(),
			photoNote: m.osintExamplePhotoNote()
		})
	);
	const preview = $derived(previewOf(seed));
	const proof = $derived(findProofPath(preview.entities, preview.edges, EXAMPLE_FROM, EXAMPLE_TO));

	let name = $state('');
	let text = $state('');
	let busy = $state(false);
	const found = $derived(text.trim() ? extractFindings(text, { origin: 'text' }) : []);

	async function start(how: () => Promise<unknown>) {
		if (busy) return;
		busy = true;
		try {
			await how();
			onstarted();
		} finally {
			busy = false;
		}
	}
	const example = () => start(() => osint.createFrom(seed, { from: EXAMPLE_FROM, to: EXAMPLE_TO }));
	const blank = () => start(() => osint.create(name || m.osintNewCase()));
	const pasted = () =>
		start(async () => {
			await osint.create(name || m.osintNewCase());
			await osint.addFindings(found);
		});
</script>

<div
	class="start grid grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] items-start gap-4 max-[900px]:grid-cols-[minmax(0,1fr)]"
>
	<section
		class="example grid grid-cols-[minmax(0,1fr)] gap-[0.85rem] rounded-2xl border border-line bg-card p-[1.1rem] max-[480px]:p-[0.85rem]"
	>
		<div class="words grid justify-items-start gap-[0.6rem]">
			<h2 class="m-0 text-[1.15rem] font-extrabold text-strong text-balance">
				{m.osintStartExampleTitle()}
			</h2>
			<p class="m-0 max-w-[62ch] text-[0.92rem] leading-[1.55] text-ink">
				{m.osintStartExampleText()}
			</p>
			<button
				type="button"
				class="primary inline-flex min-h-11 items-center justify-center gap-[0.45rem] rounded-full border border-transparent bg-accent px-[1.1rem] py-[0.4rem] text-[0.9rem] font-bold text-accent-ink transition-[border-color,filter] duration-150 hover:brightness-110 disabled:opacity-55"
				onclick={example}
				disabled={busy}
			>
				<IconPlay aria-hidden="true" />
				{m.osintStartExample()}
			</button>
			<small class="text-[0.8rem] leading-[1.5] text-muted">{m.osintStartExampleFiction()}</small>
		</div>
		<figure class="m-0 grid grid-cols-[minmax(0,1fr)] gap-[0.45rem]">
			<GraphCanvas
				still
				entities={preview.entities}
				edges={preview.edges}
				stored={preview.positions}
				path={proof?.nodeIds ?? []}
			/>
			{#if proof}
				<figcaption class="text-[0.8rem] leading-[1.5] text-muted">
					{m.osintStartExampleCaption({
						count: proof.steps.length,
						percent: `${Math.round(proof.confidence * 100)} %`
					})}
				</figcaption>
			{/if}
		</figure>
	</section>

	<section
		class="own grid grid-cols-[minmax(0,1fr)] gap-[0.85rem] rounded-2xl border border-line bg-card p-[1.1rem] max-[480px]:p-[0.85rem]"
	>
		<h2 class="m-0 text-[1.15rem] font-extrabold text-strong text-balance">{m.osintStartOwn()}</h2>
		<label class="field grid gap-[0.3rem] text-[0.85rem] font-bold text-ink">
			<span>{m.osintCaseName()}</span>
			<input
				class="min-h-11 w-full rounded-[0.7rem] border border-line bg-page px-3 py-[0.55rem] text-base font-normal text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
				bind:value={name}
				placeholder={m.osintStartNameHint()}
				maxlength="120"
			/>
		</label>
		<label class="field grid gap-[0.3rem] text-[0.85rem] font-bold text-ink">
			<span>{m.osintStartText()}</span>
			<textarea
				class="min-h-11 w-full resize-y rounded-[0.7rem] border border-line bg-page px-3 py-[0.55rem] text-base font-normal text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
				bind:value={text}
				rows="4"
				placeholder={m.osintPastePlaceholder()}></textarea>
		</label>
		<div class="found empty:hidden" aria-live="polite">
			{#if found.length}
				<ul class="m-0 flex list-none flex-wrap gap-[0.35rem] p-0">
					{#each found.slice(0, 12) as finding (finding.key)}
						<li
							class="inline-flex max-w-full items-center gap-[0.4rem] rounded-full border border-line px-[0.65rem] py-1 text-[0.8rem] text-muted"
							title={finding.label}
						>
							<span
								class="dot size-2 shrink-0 rounded-full bg-[var(--tone)]"
								style:--tone={ENTITY_COLORS[finding.type]}
							></span>
							<b class="truncate text-strong">{finding.label}</b>
							<span class="shrink-0">{entityTypeLabel(finding.type)}</span>
						</li>
					{/each}
				</ul>
			{:else if text.trim()}
				<p class="m-0 max-w-[62ch] text-[0.92rem] leading-[1.55] text-ink">
					{m.osintNothingFound()}
				</p>
			{/if}
		</div>
		<div class="actions flex flex-wrap gap-2 max-[480px]:[&>*]:flex-[1_1_100%]">
			{#if found.length}
				<button
					type="button"
					class="primary inline-flex min-h-11 items-center justify-center gap-[0.45rem] rounded-full border border-transparent bg-accent px-[1.1rem] py-[0.4rem] text-[0.9rem] font-bold text-accent-ink transition-[border-color,filter] duration-150 hover:brightness-110 disabled:opacity-55"
					onclick={pasted}
					disabled={busy}
				>
					<IconText aria-hidden="true" />
					{m.osintStartWithFound({ count: found.length })}
				</button>
			{:else}
				<button
					type="button"
					class="primary inline-flex min-h-11 items-center justify-center gap-[0.45rem] rounded-full border border-transparent bg-accent px-[1.1rem] py-[0.4rem] text-[0.9rem] font-bold text-accent-ink transition-[border-color,filter] duration-150 hover:brightness-110 disabled:opacity-55"
					onclick={blank}
					disabled={busy}
				>
					<IconPlus aria-hidden="true" />
					{m.osintStartBlank()}
				</button>
			{/if}
			<button
				type="button"
				class="quiet inline-flex min-h-11 items-center justify-center gap-[0.45rem] rounded-full border border-line px-[1.1rem] py-[0.4rem] text-[0.9rem] font-bold text-ink transition-[border-color,filter] duration-150 hover:border-accent disabled:opacity-55"
				onclick={onimport}
				disabled={busy}
			>
				<IconUpload aria-hidden="true" />
				{m.osintStartImport()}
			</button>
		</div>
		<p class="note m-0 max-w-[62ch] text-[0.8rem] leading-[1.5] text-muted">
			{m.osintStartPrivate()}
		</p>
	</section>
</div>
