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

<div class="start">
	<section class="example">
		<div class="words">
			<h2>{m.osintStartExampleTitle()}</h2>
			<p>{m.osintStartExampleText()}</p>
			<button type="button" class="primary" onclick={example} disabled={busy}>
				<IconPlay aria-hidden="true" />
				{m.osintStartExample()}
			</button>
			<small>{m.osintStartExampleFiction()}</small>
		</div>
		<figure>
			<GraphCanvas
				still
				entities={preview.entities}
				edges={preview.edges}
				stored={preview.positions}
				path={proof?.nodeIds ?? []}
			/>
			{#if proof}
				<figcaption>
					{m.osintStartExampleCaption({
						count: proof.steps.length,
						percent: `${Math.round(proof.confidence * 100)} %`
					})}
				</figcaption>
			{/if}
		</figure>
	</section>

	<section class="own">
		<h2>{m.osintStartOwn()}</h2>
		<label class="field">
			<span>{m.osintCaseName()}</span>
			<input bind:value={name} placeholder={m.osintStartNameHint()} maxlength="120" />
		</label>
		<label class="field">
			<span>{m.osintStartText()}</span>
			<textarea bind:value={text} rows="4" placeholder={m.osintPastePlaceholder()}></textarea>
		</label>
		<div class="found" aria-live="polite">
			{#if found.length}
				<ul>
					{#each found.slice(0, 12) as finding (finding.key)}
						<li title={finding.label}>
							<span class="dot" style:--tone={ENTITY_COLORS[finding.type]}></span>
							<b>{finding.label}</b>
							<span>{entityTypeLabel(finding.type)}</span>
						</li>
					{/each}
				</ul>
			{:else if text.trim()}
				<p>{m.osintNothingFound()}</p>
			{/if}
		</div>
		<div class="actions">
			{#if found.length}
				<button type="button" class="primary" onclick={pasted} disabled={busy}>
					<IconText aria-hidden="true" />
					{m.osintStartWithFound({ count: found.length })}
				</button>
			{:else}
				<button type="button" class="primary" onclick={blank} disabled={busy}>
					<IconPlus aria-hidden="true" />
					{m.osintStartBlank()}
				</button>
			{/if}
			<button type="button" class="quiet" onclick={onimport} disabled={busy}>
				<IconUpload aria-hidden="true" />
				{m.osintStartImport()}
			</button>
		</div>
		<p class="note">{m.osintStartPrivate()}</p>
	</section>
</div>

<style>
	.start {
		display: grid;
		grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr);
		gap: 1rem;
		align-items: start;
	}
	section {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.85rem;
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--card);
		padding: 1.1rem;
	}
	.words {
		display: grid;
		justify-items: start;
		gap: 0.6rem;
	}
	h2 {
		margin: 0;
		color: var(--strong);
		font-size: 1.15rem;
		font-weight: 800;
		text-wrap: balance;
	}
	p {
		margin: 0;
		max-width: 62ch;
		color: var(--ink);
		font-size: 0.92rem;
		line-height: 1.55;
	}
	small,
	.note,
	figcaption {
		color: var(--muted);
		font-size: 0.8rem;
		line-height: 1.5;
	}
	figure {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.45rem;
		margin: 0;
	}
	.field {
		display: grid;
		gap: 0.3rem;
		color: var(--ink);
		font-size: 0.85rem;
		font-weight: 700;
	}
	input,
	textarea {
		width: 100%;
		min-height: 2.75rem;
		border: 1px solid var(--line);
		border-radius: 0.7rem;
		background: var(--bg);
		padding: 0.55rem 0.75rem;
		color: var(--ink);
		font-size: 1rem;
		font-weight: 400;
	}
	textarea {
		resize: vertical;
	}
	:is(input, textarea):focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 1px;
	}
	.found:empty {
		display: none;
	}
	.found ul {
		display: flex;
		flex-wrap: wrap;
		gap: 0.35rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.found li {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		max-width: 100%;
		border: 1px solid var(--line);
		border-radius: 999px;
		padding: 0.25rem 0.65rem;
		color: var(--muted);
		font-size: 0.8rem;
	}
	.found b {
		overflow: hidden;
		color: var(--strong);
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.found li span:last-child {
		flex-shrink: 0;
	}
	.dot {
		flex-shrink: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 999px;
		background: var(--tone);
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}
	.primary,
	.quiet {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.45rem;
		min-height: 2.75rem;
		border: 1px solid transparent;
		border-radius: 999px;
		padding: 0.4rem 1.1rem;
		font-size: 0.9rem;
		font-weight: 700;
		transition:
			border-color 150ms,
			filter 150ms;
	}
	.primary {
		background: var(--accent);
		color: var(--accent-ink);
	}
	.primary:hover {
		filter: brightness(1.08);
	}
	.quiet {
		border-color: var(--line);
		color: var(--ink);
	}
	.quiet:hover {
		border-color: var(--accent);
	}
	button:disabled {
		opacity: 0.55;
	}
	@media (max-width: 900px) {
		.start {
			grid-template-columns: minmax(0, 1fr);
		}
	}
	@media (max-width: 480px) {
		section {
			padding: 0.85rem;
		}
		.actions > * {
			flex: 1 1 100%;
		}
	}
</style>
