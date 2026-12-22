<script lang="ts">
	/** The osint2 workspace shell: cases, graph, and the side panels.
	 *
	 * Local-first: the whole case lives in this browser (IndexedDB) and is
	 * only sent anywhere when the analyst captures a page or exports a file.
	 * Adapted from the Ghostint OSINT tracker, rebuilt in Svelte with the
	 * Admiralty grading and the hash-linked evidence chain as its core. */
	import { onMount } from 'svelte';
	import { m } from '#lib/paraglide/messages.js';
	import SeoHead from '#lib/SeoHead.svelte';
	import { toasts } from '#lib/toast.svelte.js';
	import IconPlus from '~icons/lucide/plus';
	import IconDownload from '~icons/lucide/download';
	import IconUpload from '~icons/lucide/upload';
	import IconTrash from '~icons/lucide/trash-2';
	import { BundleError } from './bundle.js';
	import { downloadText, readFileText, safeFileName } from './files.js';
	import { orphans, typeCounts } from './graph.js';
	import { osint } from './state.svelte.js';
	import { ENTITY_COLORS } from './types.js';
	import { entityTypeLabel } from './wording.js';
	import CapturePanel from './components/CapturePanel.svelte';
	import EntityList from './components/EntityList.svelte';
	import EvidencePanel from './components/EvidencePanel.svelte';
	import GraphCanvas from './components/GraphCanvas.svelte';
	import Inspector from './components/Inspector.svelte';
	import ProofPanel from './components/ProofPanel.svelte';
	import ReportPanel from './components/ReportPanel.svelte';

	type Tab = 'inspect' | 'chain' | 'evidence' | 'capture' | 'report';

	let tab = $state<Tab>('inspect');
	let creating = $state(false);
	let newCaseName = $state('');
	let importInput = $state<HTMLInputElement>();
	let importing = $state(false);
	let confirmingCaseDelete = $state(false);

	const entities = $derived(osint.active?.entities ?? []);
	const edges = $derived(osint.active?.edges ?? []);
	const loose = $derived(orphans(entities, edges));
	const graded = $derived(entities.filter((entity) => entity.admiralty).length);
	const types = $derived(typeCounts(entities));

	const tabs: { id: Tab; label: () => string }[] = [
		{ id: 'inspect', label: m.osintTabInspect },
		{ id: 'chain', label: m.osintChain },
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

	async function createCase() {
		const name = newCaseName;
		newCaseName = '';
		creating = false;
		await osint.create(name);
	}

	async function openCase(event: Event) {
		confirmingCaseDelete = false;
		await osint.open((event.currentTarget as HTMLSelectElement).value);
	}

	async function exportCase() {
		const text = await osint.exportActive(true);
		downloadText(safeFileName(osint.active?.name ?? 'case', 'json'), text);
	}

	async function importFile(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		if (!file) return;
		importing = true;
		try {
			const result = await osint.importBundle(await readFileText(file));
			toasts.show(m.osintImported({ entities: result.entities, evidence: result.evidence }));
		} catch (error) {
			const code = error instanceof BundleError ? error.code : 'unknown';
			toasts.show(m.osintImportFailed({ code }), { tone: 'error' });
		} finally {
			importing = false;
			input.value = '';
		}
	}

	async function removeCase() {
		if (!osint.active) return;
		if (!confirmingCaseDelete) {
			confirmingCaseDelete = true;
			return;
		}
		await osint.removeCase(osint.active.id);
		confirmingCaseDelete = false;
	}
</script>

<SeoHead title={m.osintTitle()} description={m.osintLead()} path="/osint2" />

<div class="osint">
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
			<button type="button" class="quiet" onclick={() => (creating = !creating)}>
				<IconPlus />
				{m.osintNewCase()}
			</button>
			{#if osint.active}
				<button type="button" class="quiet" onclick={exportCase}>
					<IconDownload />
					{m.osintExport()}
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
				<input
					bind:this={importInput}
					type="file"
					accept="application/json,.json"
					hidden
					onchange={importFile}
				/>
				<button type="button" class="quiet danger" onclick={removeCase}>
					<IconTrash />
					{confirmingCaseDelete ? m.osintDeleteCaseConfirm() : m.osintDeleteCase()}
				</button>
			{/if}
		</div>
	</header>

	{#if creating}
		<form
			class="create"
			onsubmit={(event) => {
				event.preventDefault();
				void createCase();
			}}
		>
			<input
				bind:value={newCaseName}
				placeholder={m.osintCaseName()}
				aria-label={m.osintCaseName()}
			/>
			<button type="submit" class="primary">{m.osintCreate()}</button>
		</form>
	{/if}

	{#if osint.degraded}
		<p class="notice">{m.osintStorageDegraded()}</p>
	{/if}

	{#if !osint.ready}
		<p class="loading">{m.osintLoading()}</p>
	{:else if !osint.active}
		<section class="empty">
			<h2>{m.osintEmptyTitle()}</h2>
			<p>{m.osintEmptyText()}</p>
			<form
				class="create"
				onsubmit={(event) => {
					event.preventDefault();
					void createCase();
				}}
			>
				<input
					bind:value={newCaseName}
					placeholder={m.osintCaseName()}
					aria-label={m.osintCaseName()}
				/>
				<button type="submit" class="primary">{m.osintCreate()}</button>
			</form>
		</section>
	{:else}
		<div class="case-line">
			<input
				class="case-name"
				value={osint.active.name}
				onchange={(event) => osint.rename(event.currentTarget.value)}
				aria-label={m.osintCaseName()}
			/>
			<span class="stat">{m.osintStatsEntities({ count: entities.length })}</span>
			<span class="stat">{m.osintStatsRelations({ count: edges.length })}</span>
			<span class="stat">{m.osintStatsGraded({ count: graded })}</span>
			<span class="stat">{m.osintStatsOrphans({ count: loose.length })}</span>
		</div>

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
			<div class="col side">
				<nav class="tabs" aria-label={m.osintPanelTabs()}>
					{#each tabs as item (item.id)}
						<button
							type="button"
							class={['tab', tab === item.id && 'active']}
							aria-pressed={tab === item.id}
							onclick={() => (tab = item.id)}
						>
							{item.label()}
							{#if item.id === 'evidence' && osint.evidence.length}
								<span class="badge">{osint.evidence.length}</span>
							{/if}
						</button>
					{/each}
				</nav>
				{#if tab === 'inspect'}
					<Inspector />
				{:else if tab === 'chain'}
					<ProofPanel />
				{:else if tab === 'evidence'}
					<EvidencePanel />
				{:else if tab === 'capture'}
					<CapturePanel />
				{:else}
					<ReportPanel />
				{/if}
			</div>
		</div>
	{/if}
</div>

<style>
	.osint {
		display: grid;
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
		font-size: 0.68rem;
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
		min-height: 2.15rem;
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
		min-height: 2.15rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--card);
		padding: 0 0.65rem;
		color: var(--muted);
		font-size: 0.72rem;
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
		border-color: #ef4444;
		color: #ef4444;
	}
	.create {
		display: flex;
		gap: 0.35rem;
		max-width: 34rem;
	}
	.create input {
		flex: 1;
		min-width: 0;
		min-height: 2.4rem;
		border: 1px solid var(--line);
		border-radius: 0.6rem;
		background: var(--bg);
		padding: 0 0.6rem;
		color: var(--ink);
		font-size: 0.85rem;
	}
	.create input:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 1px;
	}
	.primary {
		min-height: 2.4rem;
		border-radius: 999px;
		background: var(--accent);
		padding: 0 1rem;
		color: var(--accent-ink);
		font-size: 0.8rem;
		font-weight: 800;
	}
	.notice {
		margin: 0;
		border: 1px solid color-mix(in srgb, #f59e0b 45%, var(--line));
		border-radius: 0.8rem;
		background: color-mix(in srgb, #f59e0b 8%, transparent);
		padding: 0.6rem 0.8rem;
		color: #b45309;
		font-size: 0.78rem;
		font-weight: 600;
	}
	.loading {
		margin: 0;
		color: var(--muted);
		font-size: 0.85rem;
	}
	.empty {
		display: grid;
		gap: 0.6rem;
		border: 1px dashed var(--line);
		border-radius: 1rem;
		background: var(--card);
		padding: 1.4rem;
	}
	.empty h2 {
		margin: 0;
		color: var(--strong);
		font-size: 1.05rem;
		font-weight: 800;
	}
	.empty p {
		margin: 0;
		color: var(--muted);
		font-size: 0.85rem;
		line-height: 1.5;
	}
	.case-line {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.4rem;
	}
	.case-name {
		min-height: 2rem;
		min-width: 12rem;
		max-width: 24rem;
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
	.stat {
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--card);
		padding: 0.1rem 0.5rem;
		color: var(--muted);
		font-size: 0.67rem;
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
		font-size: 0.64rem;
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
		font-size: 0.64rem;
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
		min-height: 2rem;
		border-radius: 0.55rem;
		padding: 0 0.6rem;
		color: var(--muted);
		font-size: 0.72rem;
		font-weight: 700;
	}
	.tabs button:hover {
		color: var(--strong);
	}
	.tabs button.active {
		background: var(--accent-soft);
		color: var(--accent);
	}
	.badge {
		border-radius: 999px;
		background: var(--accent);
		padding: 0 0.3rem;
		color: var(--accent-ink);
		font-size: 0.58rem;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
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
