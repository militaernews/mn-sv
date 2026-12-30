<script lang="ts">
	/** Deep research pass for one anchor entity: variants, search matrix,
	 *  manual targets, and a log that keeps negative results too. The pass
	 *  runs locally; nothing is fetched until the analyst opens a link. */
	import { tick } from 'svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { toasts } from '#lib/toast.svelte.js';
	import IconExternal from '~icons/lucide/external-link';
	import IconSeal from '~icons/lucide/stamp';
	import { buildResearchPlan, previousAttempt, type ResearchQuery } from '../research.js';
	import { osint } from '../state.svelte.js';
	import { RESEARCH_RESULTS, type ResearchEntry, type ResearchResult } from '../types.js';
	import {
		entityTypeLabel,
		msg,
		researchAccessLabel,
		researchGroupLabel,
		researchResultLabel
	} from '../wording.js';

	let targetId = $state('');
	let result = $state<ResearchResult>('hit');
	let query = $state('');
	let source = $state('');
	let url = $state('');
	let note = $state('');
	let busy = $state(false);
	let form = $state<HTMLElement>();
	let queryInput = $state<HTMLInputElement>();

	const entities = $derived(osint.active?.entities ?? []);
	const selected = $derived(
		entities.find((entity) => entity.id === targetId) ??
			entities.find((entity) => entity.id === osint.selectedId) ??
			entities[0] ??
			null
	);
	const plan = $derived(selected ? buildResearchPlan(selected) : null);
	const groups = $derived.by(() => {
		const map = new Map<string, ResearchQuery[]>();
		for (const row of plan?.queries ?? []) {
			const rows = map.get(row.variant) ?? [];
			rows.push(row);
			map.set(row.variant, rows);
		}
		return [...map.entries()].map(([variant, rows], index) => ({
			variant,
			rows,
			open: index === 0
		}));
	});
	const log = $derived(osint.active?.researchLog ?? []);
	const entries = $derived([...log].sort((a, b) => b.at.localeCompare(a.at)));
	const repeat = $derived(
		selected && query.trim() && source.trim()
			? previousAttempt(log, { targetId: selected.id, query, source })
			: null
	);
	const resultCounts = $derived(
		RESEARCH_RESULTS.map((item) => ({
			result: item,
			count: log.filter((entry) => entry.result === item).length
		})).filter((item) => item.count > 0)
	);
	const targetLabel = (id: string) => entities.find((entity) => entity.id === id)?.label ?? '';

	function chooseTarget(event: Event) {
		targetId = (event.currentTarget as HTMLSelectElement).value;
	}

	async function scrollToForm() {
		await tick();
		form?.scrollIntoView({ block: 'nearest' });
		queryInput?.focus();
	}

	function useQuery(row: ResearchQuery) {
		targetId = selected?.id ?? '';
		result = 'hit';
		query = row.query;
		source = row.source;
		url = row.url;
		note = '';
		void scrollToForm();
	}

	function useEntry(entry: ResearchEntry) {
		if (entities.some((entity) => entity.id === entry.targetId)) targetId = entry.targetId;
		result = entry.result;
		query = entry.query;
		source = entry.source;
		url = entry.url;
		note = entry.note;
		void scrollToForm();
	}

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		if (!selected || !query.trim() || !source.trim() || busy) return;
		busy = true;
		try {
			const added = await osint.recordResearch({
				targetId: selected.id,
				query,
				source,
				url,
				result,
				note
			});
			if (!added) return;
			toasts.show(m.osintResearchSaved());
			result = 'hit';
			query = '';
			source = '';
			url = '';
			note = '';
		} finally {
			busy = false;
		}
	}

	async function addEntity(entryId: string) {
		busy = true;
		try {
			const entity = await osint.addResearchEntity(entryId);
			if (entity) toasts.show(m.osintResearchEntityAdded({ label: entity.label }));
		} finally {
			busy = false;
		}
	}
</script>

<section class="research" aria-labelledby="osint-research-title">
	<h2 id="osint-research-title">{m.osintResearch()}</h2>
	<p class="hint">{m.osintResearchHint()}</p>

	{#if !selected || !plan}
		<p class="empty">{m.osintResearchEmpty()}</p>
	{:else}
		<label class="field">
			<span>{m.osintResearchTarget()}</span>
			<select value={selected.id} onchange={chooseTarget}>
				{#each entities as entity (entity.id)}
					<option value={entity.id}>{entity.label} · {entityTypeLabel(entity.type)}</option>
				{/each}
			</select>
		</label>

		<div class="block">
			<h3>{m.osintResearchVariants()}</h3>
			<p class="hint">{m.osintResearchVariantsHint()}</p>
			<ul class="variants">
				{#each plan.variants as variant (variant)}
					<li>{variant}</li>
				{/each}
			</ul>
		</div>

		<div class="block">
			<h3>{m.osintResearchMatrix()}</h3>
			<p class="hint">{m.osintResearchMatrixHint()}</p>
			{#each groups as group, index (group.variant)}
				<details class="query-group" open={index === 0}>
					<summary>
						<span class="variant-name">{group.variant}</span>
						<span class="rows">{group.rows.length}</span>
					</summary>
					<ul class="queries">
						{#each group.rows as row (row.id)}
							<li>
								<div class="q-head">
									<span class="src">{row.source}</span>
									<span class="access" data-access={row.access}
										>{researchAccessLabel(row.access)}</span
									>
									<span class="group">{researchGroupLabel(row.group)}</span>
								</div>
								<code class="q-text">{row.query}</code>
								<div class="q-actions">
									<a class="pill open" href={row.url} target="_blank" rel="noopener noreferrer">
										<IconExternal aria-hidden="true" />
										{m.osintResearchOpen()}
									</a>
									<button type="button" class="pill" onclick={() => useQuery(row)}
										>{m.osintResearchLogQuery()}</button
									>
								</div>
							</li>
						{/each}
					</ul>
				</details>
			{/each}
		</div>

		<div class="block">
			<h3>{m.osintResearchManual()}</h3>
			<p class="hint">{m.osintResearchManualHint()}</p>
			<ul class="targets">
				{#each plan.targets as item (item.id)}
					<li>
						<div class="target-head">
							<strong>{msg(item.labelKey)}</strong>
							<span class="access" data-access={item.access}>
								{researchAccessLabel(item.access)}
							</span>
						</div>
						<p>{msg(item.noteKey)}</p>
						{#if item.url}
							<a class="pill open" href={item.url} target="_blank" rel="noopener noreferrer">
								<IconExternal aria-hidden="true" />
								{m.osintResearchOpen()}
							</a>
						{/if}
					</li>
				{/each}
			</ul>
		</div>

		<div class="block">
			<div class="section-head">
				<h3 id="osint-research-log-title">{m.osintResearchLog()}</h3>
				<span class="count">{log.length}</span>
			</div>
			<p class="hint">{m.osintResearchLogHint()}</p>
			{#if resultCounts.length}
				<p class="counts">
					{#each resultCounts as item (item.result)}
						<span class="result-badge" data-result={item.result}>
							{researchResultLabel(item.result)}
							{item.count}
						</span>
					{/each}
				</p>
			{/if}

			<form
				class="log-form"
				bind:this={form}
				onsubmit={submit}
				aria-labelledby="osint-research-log-title"
			>
				<fieldset class="results">
					<legend>{m.osintResearchResult()}</legend>
					<div class="result-options" role="group" aria-label={m.osintResearchResult()}>
						{#each RESEARCH_RESULTS as option (option)}
							<button
								type="button"
								class="result-chip"
								data-result={option}
								aria-pressed={result === option}
								onclick={() => (result = option)}
							>
								{researchResultLabel(option)}
							</button>
						{/each}
					</div>
				</fieldset>
				<label class="field">
					<span>{m.osintResearchQuery()}</span>
					<input
						bind:this={queryInput}
						bind:value={query}
						placeholder={m.osintResearchQueryPlaceholder()}
						required
					/>
				</label>
				<label class="field">
					<span>{m.osintResearchSource()}</span>
					<input bind:value={source} placeholder={m.osintResearchSourcePlaceholder()} required />
				</label>
				<label class="field">
					<span>{m.osintResearchUrl()}</span>
					<input bind:value={url} inputmode="url" placeholder={m.osintResearchUrlPlaceholder()} />
				</label>
				<label class="field">
					<span>{m.osintResearchNote()}</span>
					<textarea bind:value={note} rows="2" placeholder={m.osintResearchNotePlaceholder()}
					></textarea>
				</label>
				{#if repeat}
					<p class="repeat" role="status">
						{m.osintResearchRepeat({ result: researchResultLabel(repeat.result) })}
					</p>
				{/if}
				<p class="hit-hint">{m.osintResearchHitHint()}</p>
				<button type="submit" class="primary" disabled={busy || !query.trim() || !source.trim()}>
					<IconSeal aria-hidden="true" />
					{m.osintResearchSubmit()}
				</button>
			</form>

			{#if entries.length === 0}
				<p class="empty">{m.osintResearchLogEmpty()}</p>
			{:else}
				<ol class="entries">
					{#each entries as entry (entry.id)}
						<li>
							<div class="entry-head">
								<span class="result-badge" data-result={entry.result}>
									{researchResultLabel(entry.result)}
								</span>
								<time datetime={entry.at} title={entry.at}
									>{entry.at.slice(0, 16).replace('T', ' ')}</time
								>
							</div>
							<p class="entry-query">{entry.query}</p>
							<p class="entry-meta">
								{#if entry.url}
									<a href={entry.url} target="_blank" rel="noopener noreferrer">
										{entry.source || entry.url}
									</a>
								{:else}
									<span>{entry.source}</span>
								{/if}
								{#if targetLabel(entry.targetId)}
									<span class="target">→ {targetLabel(entry.targetId)}</span>
								{/if}
							</p>
							{#if entry.note}
								<p class="entry-note">{entry.note}</p>
							{/if}
							<div class="entry-actions">
								{#if entry.result === 'hit'}
									{#if entry.entityId}
										<span class="in-graph">{m.osintResearchInGraph()}</span>
									{:else}
										<button
											type="button"
											class="pill"
											disabled={busy}
											onclick={() => addEntity(entry.id)}
										>
											{m.osintResearchAddEntity()}
										</button>
									{/if}
								{/if}
								<button type="button" class="pill" onclick={() => useEntry(entry)}>
									{m.osintResearchRetry()}
								</button>
							</div>
						</li>
					{/each}
				</ol>
			{/if}
		</div>
	{/if}
</section>

<style>
	.research {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.65rem;
		align-content: start;
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--card);
		padding: 0.8rem;
		min-width: 0;
	}
	h2 {
		margin: 0;
		color: var(--strong);
		font-size: 0.95rem;
		font-weight: 800;
	}
	h3 {
		margin: 0;
		color: var(--strong);
		font-size: 0.8rem;
		font-weight: 800;
	}
	.hint {
		margin: 0;
		color: var(--muted);
		font-size: 0.75rem;
		line-height: 1.4;
	}
	.empty {
		margin: 0;
		color: var(--muted);
		font-size: 0.78rem;
	}
	.block {
		display: grid;
		gap: 0.4rem;
		min-width: 0;
		border-top: 1px solid var(--line);
		padding-top: 0.65rem;
	}
	.field {
		display: grid;
		gap: 0.15rem;
		min-width: 0;
	}
	.field span,
	legend {
		color: var(--muted);
		font-size: 0.7rem;
		font-weight: 800;
		letter-spacing: 0.02em;
	}
	input,
	select,
	textarea {
		width: 100%;
		min-width: 0;
		min-height: 2.2rem;
		border: 1px solid var(--line);
		border-radius: 0.55rem;
		background: var(--bg);
		padding: 0.35rem 0.55rem;
		color: var(--ink);
		font-size: 0.8rem;
		font-family: inherit;
	}
	textarea {
		resize: vertical;
		line-height: 1.4;
	}
	input:focus-visible,
	select:focus-visible,
	textarea:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 1px;
	}
	.variants {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.variants li {
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--bg-2);
		padding: 0.1rem 0.45rem;
		color: var(--strong);
		font-size: 0.75rem;
		font-weight: 700;
		overflow-wrap: anywhere;
	}
	.query-group {
		border: 1px solid var(--line);
		border-radius: 0.65rem;
		background: var(--bg-2);
		min-width: 0;
	}
	.query-group summary {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		min-height: 2rem;
		cursor: pointer;
		padding: 0 0.5rem;
		color: var(--strong);
		font-size: 0.78rem;
		font-weight: 800;
	}
	.variant-name {
		overflow-wrap: anywhere;
	}
	.rows {
		margin-left: auto;
		border-radius: 999px;
		background: var(--bg);
		padding: 0 0.35rem;
		color: var(--muted);
		font-size: 0.7rem;
		font-variant-numeric: tabular-nums;
	}
	.queries {
		display: grid;
		gap: 0.35rem;
		margin: 0;
		padding: 0 0.45rem 0.45rem;
		list-style: none;
	}
	.queries > li {
		display: grid;
		gap: 0.2rem;
		border: 1px solid var(--line);
		border-radius: 0.55rem;
		background: var(--card);
		padding: 0.4rem;
		min-width: 0;
	}
	.q-head,
	.target-head,
	.entry-head {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.3rem;
		min-width: 0;
	}
	.src {
		color: var(--strong);
		font-size: 0.78rem;
		font-weight: 800;
	}
	.group {
		margin-left: auto;
		color: var(--muted);
		font-size: 0.7rem;
		font-weight: 700;
	}
	.access {
		border: 1px solid var(--line);
		border-radius: 999px;
		padding: 0 0.35rem;
		color: var(--muted);
		font-size: 0.68rem;
		font-weight: 800;
		white-space: nowrap;
	}
	.access[data-access='open'] {
		border-color: color-mix(in srgb, var(--osint-good) 45%, var(--line));
		color: var(--osint-good);
	}
	.access[data-access='limited'] {
		border-color: color-mix(in srgb, var(--color-warning) 55%, var(--line));
		color: color-mix(in srgb, var(--color-warning) 75%, var(--ink));
	}
	.q-text {
		display: block;
		overflow-wrap: anywhere;
		color: var(--ink);
		font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
		font-size: 0.73rem;
		line-height: 1.4;
	}
	.q-actions,
	.entry-actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem;
	}
	.pill {
		display: inline-flex;
		align-items: center;
		gap: 0.2rem;
		min-height: 1.9rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		padding: 0 0.6rem;
		color: var(--muted);
		font-size: 0.72rem;
		font-weight: 800;
		text-decoration: none;
	}
	.pill:hover:not(:disabled) {
		border-color: var(--accent);
		color: var(--accent);
	}
	.pill:disabled {
		opacity: 0.5;
	}
	.pill.open {
		color: var(--accent);
	}
	.pill svg {
		width: 0.85rem;
		height: 0.85rem;
	}
	.targets {
		display: grid;
		gap: 0.35rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.targets > li {
		display: grid;
		gap: 0.25rem;
		border: 1px solid var(--line);
		border-radius: 0.55rem;
		background: var(--bg-2);
		padding: 0.45rem;
		min-width: 0;
	}
	.targets strong {
		color: var(--strong);
		font-size: 0.78rem;
	}
	.targets p {
		margin: 0;
		color: var(--muted);
		font-size: 0.73rem;
		line-height: 1.4;
	}
	.section-head {
		display: flex;
		align-items: center;
		gap: 0.4rem;
	}
	.count {
		border-radius: 999px;
		background: var(--accent-soft);
		padding: 0 0.35rem;
		color: var(--accent);
		font-size: 0.7rem;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
	}
	.counts {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem;
		margin: 0;
	}
	.result-badge {
		display: inline-flex;
		align-items: center;
		border: 1px solid var(--line);
		border-radius: 999px;
		padding: 0 0.4rem;
		color: var(--muted);
		font-size: 0.68rem;
		font-weight: 800;
		white-space: nowrap;
	}
	.result-badge[data-result='hit'] {
		border-color: color-mix(in srgb, var(--osint-good) 50%, var(--line));
		color: var(--osint-good);
	}
	.result-badge[data-result='collision'],
	.result-badge[data-result='blocked'] {
		border-color: color-mix(in srgb, var(--color-warning) 55%, var(--line));
		color: color-mix(in srgb, var(--color-warning) 75%, var(--ink));
	}
	.result-badge[data-result='disproven'] {
		border-color: color-mix(in srgb, var(--osint-bad) 50%, var(--line));
		color: var(--osint-bad);
	}
	.log-form {
		display: grid;
		gap: 0.45rem;
		border: 1px solid var(--line);
		border-radius: 0.65rem;
		background: var(--bg-2);
		padding: 0.55rem;
		min-width: 0;
	}
	fieldset {
		min-width: 0;
		margin: 0;
		border: 0;
		padding: 0;
	}
	legend {
		margin-bottom: 0.2rem;
		padding: 0;
	}
	.result-options {
		display: flex;
		flex-wrap: wrap;
		gap: 0.2rem;
	}
	.result-chip {
		min-height: 1.9rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--card);
		padding: 0 0.5rem;
		color: var(--muted);
		font-size: 0.7rem;
		font-weight: 800;
	}
	.result-chip[aria-pressed='true'] {
		border-color: var(--accent);
		background: var(--accent-soft);
		color: var(--accent);
	}
	.result-chip[aria-pressed='true'][data-result='hit'] {
		border-color: var(--osint-good);
		background: color-mix(in srgb, var(--osint-good) 12%, transparent);
		color: var(--osint-good);
	}
	.result-chip[aria-pressed='true'][data-result='disproven'] {
		border-color: var(--osint-bad);
		background: color-mix(in srgb, var(--osint-bad) 10%, transparent);
		color: var(--osint-bad);
	}
	.result-chip[aria-pressed='true'][data-result='collision'],
	.result-chip[aria-pressed='true'][data-result='blocked'] {
		border-color: var(--color-warning);
		background: color-mix(in srgb, var(--color-warning) 10%, transparent);
		color: color-mix(in srgb, var(--color-warning) 75%, var(--ink));
	}
	.repeat {
		margin: 0;
		border: 1px solid color-mix(in srgb, var(--color-warning) 45%, var(--line));
		border-radius: 0.5rem;
		background: color-mix(in srgb, var(--color-warning) 8%, transparent);
		padding: 0.35rem 0.5rem;
		color: var(--ink);
		font-size: 0.72rem;
		font-weight: 700;
	}
	.hit-hint {
		margin: 0;
		color: var(--muted);
		font-size: 0.7rem;
		line-height: 1.4;
	}
	.primary {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.25rem;
		min-height: 2.25rem;
		border-radius: 999px;
		background: var(--accent);
		padding: 0 0.85rem;
		color: var(--accent-ink);
		font-size: 0.75rem;
		font-weight: 800;
	}
	.primary:disabled {
		opacity: 0.45;
	}
	.entries {
		display: grid;
		gap: 0.4rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.entries > li {
		display: grid;
		gap: 0.2rem;
		border: 1px solid var(--line);
		border-radius: 0.55rem;
		background: var(--bg-2);
		padding: 0.45rem;
		min-width: 0;
	}
	.entry-head time {
		margin-left: auto;
		color: var(--muted);
		font-size: 0.7rem;
		font-variant-numeric: tabular-nums;
	}
	.entry-query {
		margin: 0;
		overflow-wrap: anywhere;
		color: var(--strong);
		font-size: 0.78rem;
		font-weight: 800;
	}
	.entry-meta {
		display: flex;
		flex-wrap: wrap;
		gap: 0.3rem;
		margin: 0;
		color: var(--muted);
		font-size: 0.72rem;
	}
	.entry-meta a {
		overflow-wrap: anywhere;
		color: var(--accent);
	}
	.target {
		color: var(--muted);
	}
	.entry-note {
		margin: 0;
		overflow-wrap: anywhere;
		color: var(--ink);
		font-size: 0.73rem;
		line-height: 1.4;
	}
	.in-graph {
		display: inline-flex;
		align-items: center;
		color: var(--osint-good);
		font-size: 0.72rem;
		font-weight: 800;
	}
</style>
