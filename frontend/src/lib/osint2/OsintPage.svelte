<script lang="ts">
	/** The osint2 workspace shell: cases, graph, and the side panels.
	 *
	 * Local-first: the whole case lives in this browser (IndexedDB) and is
	 * only sent anywhere when the analyst captures a page or exports a file.
	 * Adapted from the Ghostint OSINT tracker, rebuilt in Svelte with the
	 * Admiralty grading and the hash-linked evidence chain as its core. */
	import { onMount, tick } from 'svelte';
	import { m } from '#lib/paraglide/messages.js';
	import SeoHead from '#lib/SeoHead.svelte';
	import { toasts } from '#lib/toast.svelte.js';
	import IconPlus from '~icons/lucide/plus';
	import IconBack from '~icons/lucide/arrow-left';
	import IconDownload from '~icons/lucide/download';
	import IconUpload from '~icons/lucide/upload';
	import IconTrash from '~icons/lucide/trash-2';
	import { BundleError } from './bundle.js';
	import { downloadText, readFileText, safeFileName } from './files.js';
	import { orphans, typeCounts } from './graph.js';
	import { osint } from './state.svelte.js';
	import type { NextStep, StepId } from './next.js';
	import { ENTITY_COLORS } from './types.js';
	import { entityTypeLabel } from './wording.js';
	import CapturePanel from './components/CapturePanel.svelte';
	import EntityList from './components/EntityList.svelte';
	import EvidencePanel from './components/EvidencePanel.svelte';
	import GraphCanvas from './components/GraphCanvas.svelte';
	import Inspector from './components/Inspector.svelte';
	import NextSteps from './components/NextSteps.svelte';
	import ProofPanel from './components/ProofPanel.svelte';
	import ReportPanel from './components/ReportPanel.svelte';
	import ResearchPanel from './components/ResearchPanel.svelte';
	import StartScreen from './components/StartScreen.svelte';

	type Tab = 'inspect' | 'chain' | 'research' | 'evidence' | 'capture' | 'report';

	let tab = $state<Tab>('inspect');
	/** The start screen over an open case, to begin another one. */
	let starting = $state(false);
	let side = $state<HTMLElement>();
	let dropping = $state(false);
	let importInput = $state<HTMLInputElement>();
	let importing = $state(false);

	const entities = $derived(osint.active?.entities ?? []);
	const edges = $derived(osint.active?.edges ?? []);
	const loose = $derived(orphans(entities, edges));
	const graded = $derived(entities.filter((entity) => entity.admiralty).length);
	const types = $derived(typeCounts(entities));

	const tabs: { id: Tab; label: () => string }[] = [
		{ id: 'inspect', label: m.osintTabInspect },
		{ id: 'chain', label: m.osintChain },
		{ id: 'research', label: m.osintResearch },
		{ id: 'evidence', label: m.osintEvidence },
		{ id: 'capture', label: m.osintCapture },
		{ id: 'report', label: m.osintReport }
	];

	onMount(() => {
		void osint.load();
		const flush = () => osint.flush();
		window.addEventListener('pagehide', flush);
		return () => window.removeEventListener('pagehide', flush);
	});

	async function openCase(event: Event) {
		starting = false;
		await osint.open((event.currentTarget as HTMLSelectElement).value);
	}

	async function exportCase() {
		const text = await osint.exportActive(true);
		downloadText(safeFileName(osint.active?.name ?? 'case', 'json'), text);
	}

	async function importFile(file: File | undefined) {
		if (!file || importing) return;
		importing = true;
		try {
			const result = await osint.importBundle(await readFileText(file));
			starting = false;
			toasts.show(m.osintImported({ entities: result.entities, evidence: result.evidence }));
		} catch (error) {
			const code = error instanceof BundleError ? error.code : 'unknown';
			toasts.show(IMPORT_ERRORS[code]?.() ?? m.osintImportFailed({ code }), { tone: 'error' });
		} finally {
			importing = false;
		}
	}
	const IMPORT_ERRORS: Record<string, (() => string) | undefined> = {
		'not-json': m.osintImportNotCase,
		'wrong-format': m.osintImportNotCase,
		'no-case': m.osintImportNotCase,
		'wrong-version': m.osintImportNewer
	};

	const carriesFile = (event: DragEvent) => event.dataTransfer?.types.includes('Files') ?? false;
	function dragOver(event: DragEvent) {
		if (!carriesFile(event)) return;
		event.preventDefault();
		dropping = true;
	}
	function dragLeave(event: DragEvent) {
		// Left the window, not just one element for another.
		if (!event.relatedTarget) dropping = false;
	}
	function drop(event: DragEvent) {
		if (!carriesFile(event)) return;
		event.preventDefault();
		dropping = false;
		void importFile(event.dataTransfer?.files[0]);
	}

	async function removeCase() {
		if (!osint.active) return;
		const { id, name } = osint.active;
		const undo = await osint.removeCase(id);
		toasts.show(m.osintCaseRemoved({ name }), {
			duration: 12_000,
			action: { label: m.toastUndo(), run: () => void undo() }
		});
	}

	async function connect(from: string, to: string) {
		const edge = await osint.addEdge({ from, to, relation: 'related' });
		if (!edge) return;
		osint.selectedId = from;
		tab = 'inspect';
		toasts.show(m.osintConnected(), {
			action: { label: m.toastUndo(), run: () => void osint.removeEdge(edge.id) }
		});
	}

	const PLACE: Record<StepId, Tab> = {
		add: 'inspect',
		link: 'inspect',
		grade: 'inspect',
		prove: 'chain',
		verify: 'evidence'
	};
	async function goTo(step: NextStep) {
		if (step.entityId) osint.selectedId = step.entityId;
		tab = PLACE[step.id];
		await tick();
		if (step.id === 'add') {
			document.getElementById('osint-new-label')?.focus();
			return;
		}
		const box = side?.getBoundingClientRect();
		if (box && (box.top > innerHeight - 160 || box.top < 0))
			side?.scrollIntoView({ block: 'start' });
		side?.querySelector<HTMLElement>(`[data-step='${step.id}']`)?.scrollIntoView({
			block: 'nearest'
		});
	}

	function pressTab(event: KeyboardEvent) {
		const at = tabs.findIndex(({ id }) => id === tab);
		const next = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: tabs.length - 1 }[
			event.key
		];
		if (next === undefined) return;
		event.preventDefault();
		tab = tabs[(next + tabs.length) % tabs.length].id;
		document.getElementById(`osint-tab-${tab}`)?.focus();
	}
</script>

<SeoHead title={m.osintTitle()} description={m.osintLead()} path="/osint2" />

<svelte:window ondragover={dragOver} ondragleave={dragLeave} ondrop={drop} />

<div class="osint">
	{#if dropping}
		<div class="drop"><IconUpload aria-hidden="true" /> {m.osintDrop()}</div>
	{/if}
	<input
		bind:this={importInput}
		type="file"
		accept="application/json,.json"
		hidden
		onchange={(event) => {
			const input = event.currentTarget;
			void importFile(input.files?.[0]).then(() => (input.value = ''));
		}}
	/>
	<header class="head">
		<div class="intro">
			<p class="eyebrow">{m.osintEyebrow()}</p>
			<h1>{m.osintTitle()}</h1>
			<p class="lead">{m.osintLead()}</p>
		</div>
		<div class="case-bar">
			{#if osint.cases.length}
				<select value={osint.active?.id ?? ''} onchange={openCase} aria-label={m.osintCases()}>
					{#each osint.cases as item (item.id)}
						<option value={item.id}>{item.name} · {item.entities}</option>
					{/each}
				</select>
			{/if}
			{#if osint.active && !starting}
				<button type="button" class="quiet" onclick={() => (starting = true)}>
					<IconPlus />
					{m.osintNewCase()}
				</button>
				<button
					type="button"
					class="quiet"
					onclick={() => importInput?.click()}
					disabled={importing}
				>
					<IconUpload />
					{m.osintImport()}
				</button>
				<button type="button" class="quiet" onclick={exportCase}>
					<IconDownload />
					{m.osintExport()}
				</button>
				<button type="button" class="quiet danger" onclick={removeCase}>
					<IconTrash />
					{m.osintDeleteCase()}
				</button>
			{:else if osint.active}
				<button type="button" class="quiet" onclick={() => (starting = false)}>
					<IconBack />
					{m.osintBackToCase()}
				</button>
			{/if}
		</div>
	</header>

	{#if osint.degraded}
		<p class="notice">{m.osintStorageDegraded()}</p>
	{/if}

	{#if !osint.ready}
		<p class="loading">{m.osintLoading()}</p>
	{:else if !osint.active || starting}
		<StartScreen
			onstarted={() => {
				starting = false;
				tab = 'inspect';
			}}
			onimport={() => importInput?.click()}
		/>
	{:else}
		<div class="case-line">
			<input
				class="case-name"
				value={osint.active.name}
				onchange={(event) => osint.rename(event.currentTarget.value)}
				aria-label={m.osintCaseName()}
			/>
			<span class="fact">{m.osintStatsEntities({ count: entities.length })}</span>
			<span class="fact">{m.osintStatsRelations({ count: edges.length })}</span>
			<span class="fact">{m.osintStatsGraded({ count: graded })}</span>
			<span class="fact">{m.osintStatsOrphans({ count: loose.length })}</span>
		</div>

		<NextSteps onpick={goTo} />

		{#key osint.active.id}
			<div class="workspace">
				<div class="col entities">
					<EntityList />
				</div>
				<div class="col graph">
					<GraphCanvas
						{entities}
						{edges}
						stored={osint.active.positions}
						selectedId={osint.selectedId}
						path={tab === 'chain' && osint.lastChain && osint.lastChain.nodeIds.length > 1
							? osint.lastChain.nodeIds
							: []}
						onconnect={connect}
						onselect={(id) => (osint.selectedId = id)}
						onmove={(id, point) => osint.moveEntity(id, point)}
					/>
					<div class="legend">
						{#each types.slice(0, 6) as row (row.type)}
							<span class="legend-item">
								<span class="dot" style:--tone={ENTITY_COLORS[row.type]}></span>
								{entityTypeLabel(row.type)}
								{row.count}
							</span>
						{/each}
						<span class="legend-hint">{m.osintGraphHint()}</span>
					</div>
				</div>
				<div class="col side" bind:this={side}>
					<div
						class="tabs"
						role="tablist"
						tabindex="-1"
						aria-label={m.osintPanelTabs()}
						onkeydown={pressTab}
					>
						{#each tabs as item (item.id)}
							<button
								type="button"
								role="tab"
								id="osint-tab-{item.id}"
								aria-selected={tab === item.id}
								aria-controls="osint-panel"
								tabindex={tab === item.id ? 0 : -1}
								onclick={() => (tab = item.id)}
							>
								{item.label()}
								{#if item.id === 'evidence' && osint.evidence.length}
									<span class="badge">{osint.evidence.length}</span>
								{/if}
								{#if item.id === 'research' && (osint.active?.researchLog?.length ?? 0)}
									<span class="badge">{osint.active?.researchLog.length}</span>
								{/if}
							</button>
						{/each}
					</div>
					<div id="osint-panel" role="tabpanel" aria-labelledby="osint-tab-{tab}">
						{#if tab === 'inspect'}
							<Inspector />
						{:else if tab === 'chain'}
							<ProofPanel />
						{:else if tab === 'research'}
							<ResearchPanel />
						{:else if tab === 'evidence'}
							<EvidencePanel />
						{:else if tab === 'capture'}
							<CapturePanel />
						{:else}
							<ReportPanel />
						{/if}
					</div>
				</div>
			</div>
		{/key}
	{/if}
</div>

<style>
	.osint {
		--osint-good: light-dark(#15803d, #4ade80);
		--osint-bad: light-dark(#b91c1c, #f87171);
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.9rem;
		max-width: 1440px;
		margin: 0 auto;
		padding: 1rem 1rem 3rem;
	}
	.head {
		display: flex;
		flex-wrap: wrap;
		align-items: end;
		justify-content: space-between;
		gap: 0.9rem;
	}
	.intro {
		max-width: 46rem;
		min-width: 0;
	}
	.eyebrow {
		margin: 0;
		color: var(--accent);
		font-size: 0.78rem;
		font-weight: 800;
		letter-spacing: 0.14em;
		text-transform: uppercase;
	}
	h1 {
		margin: 0.1rem 0 0;
		letter-spacing: -0.02em;
		color: var(--strong);
		font-size: clamp(1.5rem, 3vw, 2.1rem);
		font-weight: 800;
	}
	.lead {
		margin: 0.3rem 0 0;
		max-width: 40rem;
		color: var(--muted);
		font-size: 0.88rem;
		line-height: 1.5;
	}
	.case-bar {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.3rem;
	}
	.case-bar select {
		min-height: 2.4rem;
		max-width: 14rem;
		border: 1px solid var(--line);
		border-radius: 0.6rem;
		background: var(--bg);
		color: var(--ink);
		padding: 0 0.45rem;
		font-size: 0.78rem;
		font-weight: 700;
	}
	.quiet {
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
		min-height: 2.4rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--card);
		padding: 0 0.65rem;
		color: var(--muted);
		font-size: 0.78rem;
		font-weight: 700;
	}
	.quiet:hover:not(:disabled) {
		border-color: var(--accent);
		color: var(--accent);
	}
	.quiet:disabled {
		opacity: 0.5;
	}
	.quiet.danger:hover {
		border-color: var(--osint-bad);
		color: var(--osint-bad);
	}
	.notice {
		margin: 0;
		border: 1px solid color-mix(in srgb, var(--color-warning) 45%, var(--line));
		border-radius: 0.8rem;
		background: color-mix(in srgb, var(--color-warning) 8%, transparent);
		padding: 0.6rem 0.8rem;
		color: var(--ink);
		font-size: 0.78rem;
		font-weight: 600;
	}
	.loading {
		margin: 0;
		color: var(--muted);
		font-size: 0.85rem;
	}
	.case-line {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.4rem;
	}
	.case-name {
		min-height: 2rem;
		field-sizing: content;
		min-width: 12rem;
		max-width: min(100%, 40rem);
		border: 1px solid transparent;
		border-radius: 0.5rem;
		background: none;
		padding: 0 0.4rem;
		color: var(--strong);
		font-size: 1rem;
		font-weight: 800;
	}
	.case-name:hover {
		border-color: var(--line);
	}
	.case-name:focus-visible {
		border-color: var(--accent);
		outline: none;
		background: var(--bg);
	}
	.fact {
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--card);
		padding: 0.1rem 0.5rem;
		color: var(--muted);
		font-size: 0.78rem;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
	}
	.workspace {
		display: grid;
		grid-template-columns: minmax(220px, 260px) minmax(0, 1fr) minmax(300px, 360px);
		gap: 0.75rem;
		align-items: start;
	}
	.col {
		min-width: 0;
	}
	.graph {
		display: grid;
		gap: 0.4rem;
	}
	.legend {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.35rem;
	}
	.legend-item {
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--card);
		padding: 0.05rem 0.45rem;
		color: var(--muted);
		font-size: 0.78rem;
		font-weight: 700;
	}
	.dot {
		width: 0.45rem;
		height: 0.45rem;
		border-radius: 999px;
		background: var(--tone);
	}
	.legend-hint {
		margin-left: auto;
		color: var(--muted);
		font-size: 0.78rem;
	}
	.side {
		display: grid;
		gap: 0.5rem;
	}
	.tabs {
		display: flex;
		flex-wrap: wrap;
		gap: 0.2rem;
	}
	.tabs button {
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
		min-height: 2.25rem;
		border-radius: 0.55rem;
		padding: 0 0.5rem;
		color: var(--muted);
		font-size: 0.78rem;
		font-weight: 700;
	}
	.tabs button:hover {
		color: var(--strong);
	}
	.tabs [aria-selected='true'] {
		background: var(--accent-soft);
		color: var(--accent);
		box-shadow: inset 0 -2px var(--accent);
	}
	.badge {
		border-radius: 999px;
		background: var(--accent);
		padding: 0 0.3rem;
		color: var(--accent-ink);
		font-size: 0.78rem;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
	}
	.drop {
		position: fixed;
		inset: 0.75rem;
		z-index: 60;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.6rem;
		border: 3px dashed var(--accent);
		border-radius: 1.25rem;
		background: color-mix(in srgb, var(--bg) 88%, transparent);
		color: var(--strong);
		font-size: 1.1rem;
		font-weight: 800;
		pointer-events: none;
	}
	/* The panels are long; the graph stays in view beside them. */
	@media (min-width: 1181px) {
		.graph {
			position: sticky;
			top: calc(var(--site-header, 4rem) + 0.75rem);
		}
	}
	.side {
		scroll-margin-top: calc(var(--site-header, 4rem) + 0.5rem);
	}
	/* Fingers need more room than a mouse, in every panel. */
	@media (pointer: coarse) {
		.osint.osint :global(:is(button, select, summary, input:not([type='range']))) {
			min-width: 2.75rem;
			min-height: 2.75rem;
		}
		.osint.osint :global(:is(select, textarea, input)) {
			font-size: 1rem;
		}
	}
	@media (max-width: 1180px) {
		.workspace {
			grid-template-columns: minmax(220px, 280px) minmax(0, 1fr);
		}
		.side {
			grid-column: 1 / -1;
		}
	}
	@media (max-width: 760px) {
		.osint {
			padding-inline: 0.65rem;
		}
		.workspace {
			grid-template-columns: minmax(0, 1fr);
		}
		.graph {
			order: -1;
		}
		.side {
			grid-column: auto;
		}
		.case-bar select {
			max-width: none;
			flex: 1;
		}
	}
</style>
