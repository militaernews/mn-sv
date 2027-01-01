<script lang="ts">
	/** The osint2 workspace shell: cases, graph, and the side panels.
	 *
	 * Local-first: the whole case lives in this browser (IndexedDB) and is
	 * only sent anywhere when the analyst captures a page or exports a file.
	 * Adapted from the Ghostint OSINT tracker, rebuilt in Svelte with the
	 * Admiralty grading and the hash-linked evidence chain as its core. */
	import { onMount, tick } from 'svelte';
	import { m } from '#lib/paraglide/messages.js';
	import PageHeader from '#lib/PageHeader.svelte';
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

<main
	class="osint mx-auto grid w-full max-w-wide min-w-0 grid-cols-[minmax(0,1fr)] gap-[0.9rem] px-[var(--page-gutter)] pt-[var(--page-top)] pb-[var(--page-bottom)] [--osint-good:light-dark(#15803d,#4ade80)] [--osint-bad:light-dark(#b91c1c,#f87171)] max-[760px]:px-[0.65rem] [@media(any-pointer:coarse)]:[&_:is(button,select,summary,input:not([type=range]))]:min-h-11 [@media(any-pointer:coarse)]:[&_:is(button,select,summary,input:not([type=range]))]:min-w-11 [@media(any-pointer:coarse)]:[&_:is(select,textarea,input)]:text-base"
>
	{#if dropping}
		<div
			class="drop pointer-events-none fixed inset-3 z-[60] flex items-center justify-center gap-[0.6rem] rounded-[1.25rem] border-[3px] border-dashed border-accent bg-[color-mix(in_srgb,var(--bg)_88%,transparent)] text-[1.1rem] font-extrabold text-strong"
		>
			<IconUpload aria-hidden="true" />
			{m.osintDrop()}
		</div>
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
	<PageHeader eyebrow={m.osintEyebrow()} title={m.osintTitle()} lead={m.osintLead()}>
		<div class="case-bar mt-4 flex flex-wrap items-center gap-[0.3rem]">
			{#if osint.cases.length}
				<select
					class="max-w-56 min-h-[2.4rem] rounded-[0.6rem] border border-line bg-page px-[0.45rem] text-[0.78rem] font-bold text-ink max-[760px]:max-w-none max-[760px]:flex-1"
					value={osint.active?.id ?? ''}
					onchange={openCase}
					aria-label={m.osintCases()}
				>
					{#each osint.cases as item (item.id)}
						<option value={item.id}>{item.name} · {item.entities}</option>
					{/each}
				</select>
			{/if}
			{#if osint.active && !starting}
				<button
					type="button"
					class="quiet inline-flex min-h-[2.4rem] items-center gap-1 rounded-full border border-line bg-card px-[0.65rem] text-[0.78rem] font-bold text-muted enabled:hover:border-accent enabled:hover:text-accent disabled:opacity-50"
					onclick={() => (starting = true)}
				>
					<IconPlus />
					{m.osintNewCase()}
				</button>
				<button
					type="button"
					class="quiet inline-flex min-h-[2.4rem] items-center gap-1 rounded-full border border-line bg-card px-[0.65rem] text-[0.78rem] font-bold text-muted enabled:hover:border-accent enabled:hover:text-accent disabled:opacity-50"
					onclick={() => importInput?.click()}
					disabled={importing}
				>
					<IconUpload />
					{m.osintImport()}
				</button>
				<button
					type="button"
					class="quiet inline-flex min-h-[2.4rem] items-center gap-1 rounded-full border border-line bg-card px-[0.65rem] text-[0.78rem] font-bold text-muted enabled:hover:border-accent enabled:hover:text-accent disabled:opacity-50"
					onclick={exportCase}
				>
					<IconDownload />
					{m.osintExport()}
				</button>
				<button
					type="button"
					class="quiet danger inline-flex min-h-[2.4rem] items-center gap-1 rounded-full border border-line bg-card px-[0.65rem] text-[0.78rem] font-bold text-muted enabled:hover:border-[var(--osint-bad)] enabled:hover:text-[var(--osint-bad)] disabled:opacity-50"
					onclick={removeCase}
				>
					<IconTrash />
					{m.osintDeleteCase()}
				</button>
			{:else if osint.active}
				<button
					type="button"
					class="quiet inline-flex min-h-[2.4rem] items-center gap-1 rounded-full border border-line bg-card px-[0.65rem] text-[0.78rem] font-bold text-muted enabled:hover:border-accent enabled:hover:text-accent disabled:opacity-50"
					onclick={() => (starting = false)}
				>
					<IconBack />
					{m.osintBackToCase()}
				</button>
			{/if}
		</div>
	</PageHeader>

	{#if osint.degraded}
		<p
			class="notice m-0 rounded-[0.8rem] border border-[color-mix(in_srgb,var(--color-warning)_45%,var(--line))] bg-[color-mix(in_srgb,var(--color-warning)_8%,transparent)] px-[0.8rem] py-[0.6rem] text-[0.78rem] font-semibold text-ink"
		>
			{m.osintStorageDegraded()}
		</p>
	{/if}

	{#if !osint.ready}
		<p class="loading-note m-0 text-[0.85rem] text-muted">{m.osintLoading()}</p>
	{:else if !osint.active || starting}
		<StartScreen
			onstarted={() => {
				starting = false;
				tab = 'inspect';
			}}
			onimport={() => importInput?.click()}
		/>
	{:else}
		<div class="case-line flex flex-wrap items-center gap-[0.4rem]">
			<input
				class="case-name min-h-8 min-w-48 max-w-[min(100%,40rem)] rounded-lg border border-transparent bg-transparent px-[0.4rem] text-base font-extrabold text-strong [field-sizing:content] hover:border-line focus-visible:border-accent focus-visible:bg-page focus-visible:outline-none"
				value={osint.active.name}
				onchange={(event) => osint.rename(event.currentTarget.value)}
				aria-label={m.osintCaseName()}
			/>
			<span
				class="fact rounded-full border border-line bg-card px-2 py-[0.1rem] text-[0.78rem] font-bold text-muted tabular-nums"
				>{m.osintStatsEntities({ count: entities.length })}</span
			>
			<span
				class="fact rounded-full border border-line bg-card px-2 py-[0.1rem] text-[0.78rem] font-bold text-muted tabular-nums"
				>{m.osintStatsRelations({ count: edges.length })}</span
			>
			<span
				class="fact rounded-full border border-line bg-card px-2 py-[0.1rem] text-[0.78rem] font-bold text-muted tabular-nums"
				>{m.osintStatsGraded({ count: graded })}</span
			>
			<span
				class="fact rounded-full border border-line bg-card px-2 py-[0.1rem] text-[0.78rem] font-bold text-muted tabular-nums"
				>{m.osintStatsOrphans({ count: loose.length })}</span
			>
		</div>

		<NextSteps onpick={goTo} />

		{#key osint.active.id}
			<div
				class="workspace grid grid-cols-[minmax(220px,260px)_minmax(0,1fr)_minmax(300px,360px)] items-start gap-3 max-[1180px]:grid-cols-[minmax(220px,280px)_minmax(0,1fr)] max-[760px]:grid-cols-[minmax(0,1fr)]"
			>
				<div class="col entities min-w-0">
					<EntityList />
				</div>
				<div
					class="col graph grid min-w-0 gap-[0.4rem] [@media(min-width:761px)_and_(min-height:36rem)]:sticky [@media(min-width:761px)_and_(min-height:36rem)]:top-[var(--sticky-top)] [@media(min-width:761px)_and_(min-height:36rem)]:self-start max-[760px]:-order-1"
				>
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
					<div class="legend flex flex-wrap items-center gap-[0.35rem]">
						{#each types.slice(0, 6) as row (row.type)}
							<span
								class="legend-item inline-flex items-center gap-1 rounded-full border border-line bg-card px-[0.45rem] py-[0.05rem] text-[0.78rem] font-bold text-muted"
							>
								<span
									class="dot size-[0.45rem] rounded-full bg-[var(--tone)]"
									style:--tone={ENTITY_COLORS[row.type]}
								></span>
								{entityTypeLabel(row.type)}
								{row.count}
							</span>
						{/each}
						<span class="legend-hint ml-auto text-[0.78rem] text-muted">{m.osintGraphHint()}</span>
					</div>
				</div>
				<div
					class="col side grid min-w-0 scroll-mt-[var(--sticky-top)] gap-2 max-[1180px]:col-span-full max-[760px]:col-auto!"
					bind:this={side}
				>
					<div
						class="tabs flex flex-wrap gap-[0.2rem]"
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
								class="inline-flex min-h-9 items-center gap-1 rounded-[0.55rem] px-2 text-[0.78rem] font-bold text-muted hover:text-strong aria-selected:bg-accent-soft aria-selected:text-accent aria-selected:shadow-[inset_0_-2px_var(--accent)]"
								onclick={() => (tab = item.id)}
							>
								{item.label()}
								{#if item.id === 'evidence' && osint.evidence.length}
									<span class="badge badge-primary badge-sm font-extrabold tabular-nums"
										>{osint.evidence.length}</span
									>
								{/if}
								{#if item.id === 'research' && (osint.active?.researchLog?.length ?? 0)}
									<span class="badge badge-primary badge-sm font-extrabold tabular-nums"
										>{osint.active?.researchLog.length}</span
									>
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
</main>
