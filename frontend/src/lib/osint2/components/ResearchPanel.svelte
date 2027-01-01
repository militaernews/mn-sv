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

<section
	class="research grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-[0.65rem] rounded-2xl border border-line bg-card p-[0.8rem]"
	aria-labelledby="osint-research-title"
>
	<h2 id="osint-research-title" class="m-0 text-[0.95rem] font-extrabold text-strong">
		{m.osintResearch()}
	</h2>
	<p class="hint m-0 text-xs leading-[1.4] text-muted">{m.osintResearchHint()}</p>

	{#if !selected || !plan}
		<p class="empty m-0 text-[0.78rem] text-muted">{m.osintResearchEmpty()}</p>
	{:else}
		<label class="field grid min-w-0 gap-[0.15rem]">
			<span class="text-[0.7rem] font-extrabold tracking-[0.02em] text-muted"
				>{m.osintResearchTarget()}</span
			>
			<select
				class="min-h-[2.2rem] w-full min-w-0 rounded-[0.55rem] border border-line bg-page px-[0.55rem] py-[0.35rem] text-[0.8rem] text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent [font-family:inherit]"
				value={selected.id}
				onchange={chooseTarget}
			>
				{#each entities as entity (entity.id)}
					<option value={entity.id}>{entity.label} · {entityTypeLabel(entity.type)}</option>
				{/each}
			</select>
		</label>

		<div class="block grid min-w-0 gap-[0.4rem] border-t border-line pt-[0.65rem]">
			<h3 class="m-0 text-[0.8rem] font-extrabold text-strong">{m.osintResearchVariants()}</h3>
			<p class="hint m-0 text-xs leading-[1.4] text-muted">{m.osintResearchVariantsHint()}</p>
			<ul class="variants m-0 flex list-none flex-wrap gap-1 p-0">
				{#each plan.variants as variant (variant)}
					<li
						class="rounded-full border border-line bg-page-2 px-[0.45rem] py-[0.1rem] text-xs font-bold text-strong [overflow-wrap:anywhere]"
					>
						{variant}
					</li>
				{/each}
			</ul>
		</div>

		<div class="block grid min-w-0 gap-[0.4rem] border-t border-line pt-[0.65rem]">
			<h3 class="m-0 text-[0.8rem] font-extrabold text-strong">{m.osintResearchMatrix()}</h3>
			<p class="hint m-0 text-xs leading-[1.4] text-muted">{m.osintResearchMatrixHint()}</p>
			{#each groups as group, index (group.variant)}
				<details
					class="query-group min-w-0 rounded-[0.65rem] border border-line bg-page-2"
					open={index === 0}
				>
					<summary
						class="flex min-h-8 cursor-pointer items-center gap-[0.4rem] px-2 text-[0.78rem] font-extrabold text-strong"
					>
						<span class="variant-name [overflow-wrap:anywhere]">{group.variant}</span>
						<span
							class="rows ml-auto rounded-full bg-page px-[0.35rem] text-[0.7rem] text-muted tabular-nums"
							>{group.rows.length}</span
						>
					</summary>
					<ul class="queries m-0 grid list-none gap-[0.35rem] px-[0.45rem] pt-0 pb-[0.45rem]">
						{#each group.rows as row (row.id)}
							<li
								class="grid min-w-0 gap-[0.2rem] rounded-[0.55rem] border border-line bg-card p-[0.4rem]"
							>
								<div class="q-head flex min-w-0 flex-wrap items-center gap-[0.3rem]">
									<span class="src text-[0.78rem] font-extrabold text-strong">{row.source}</span>
									<span
										class="access whitespace-nowrap rounded-full border border-line px-[0.35rem] text-[0.68rem] font-extrabold text-muted data-[access=open]:border-[color-mix(in_srgb,var(--osint-good)_45%,var(--line))] data-[access=open]:text-[var(--osint-good)] data-[access=limited]:border-[color-mix(in_srgb,var(--color-warning)_55%,var(--line))] data-[access=limited]:text-[color-mix(in_srgb,var(--color-warning)_75%,var(--ink))]"
										data-access={row.access}>{researchAccessLabel(row.access)}</span
									>
									<span class="group ml-auto text-[0.7rem] font-bold text-muted"
										>{researchGroupLabel(row.group)}</span
									>
								</div>
								<code
									class="q-text block text-[0.73rem] leading-[1.4] text-ink [overflow-wrap:anywhere] [font-family:ui-monospace,SFMono-Regular,Menlo,monospace]"
									>{row.query}</code
								>
								<div class="q-actions flex flex-wrap gap-1">
									<a
										class="pill open inline-flex min-h-[1.9rem] items-center gap-[0.2rem] rounded-full border border-line px-[0.6rem] text-[0.72rem] font-extrabold text-accent no-underline [&:not(:disabled):hover]:border-accent [&:not(:disabled):hover]:text-accent"
										href={row.url}
										target="_blank"
										rel="noopener noreferrer"
									>
										<IconExternal aria-hidden="true" />
										{m.osintResearchOpen()}
									</a>
									<button
										type="button"
										class="pill inline-flex min-h-[1.9rem] items-center gap-[0.2rem] rounded-full border border-line px-[0.6rem] text-[0.72rem] font-extrabold text-muted no-underline [&:not(:disabled):hover]:border-accent [&:not(:disabled):hover]:text-accent disabled:opacity-50"
										onclick={() => useQuery(row)}>{m.osintResearchLogQuery()}</button
									>
								</div>
							</li>
						{/each}
					</ul>
				</details>
			{/each}
		</div>

		<div class="block grid min-w-0 gap-[0.4rem] border-t border-line pt-[0.65rem]">
			<h3 class="m-0 text-[0.8rem] font-extrabold text-strong">{m.osintResearchManual()}</h3>
			<p class="hint m-0 text-xs leading-[1.4] text-muted">{m.osintResearchManualHint()}</p>
			<ul class="targets m-0 grid list-none gap-[0.35rem] p-0">
				{#each plan.targets as item (item.id)}
					<li
						class="grid min-w-0 gap-[0.25rem] rounded-[0.55rem] border border-line bg-page-2 p-[0.45rem]"
					>
						<div class="target-head flex min-w-0 flex-wrap items-center gap-[0.3rem]">
							<strong class="text-[0.78rem] text-strong">{msg(item.labelKey)}</strong>
							<span
								class="access whitespace-nowrap rounded-full border border-line px-[0.35rem] text-[0.68rem] font-extrabold text-muted data-[access=open]:border-[color-mix(in_srgb,var(--osint-good)_45%,var(--line))] data-[access=open]:text-[var(--osint-good)] data-[access=limited]:border-[color-mix(in_srgb,var(--color-warning)_55%,var(--line))] data-[access=limited]:text-[color-mix(in_srgb,var(--color-warning)_75%,var(--ink))]"
								data-access={item.access}
							>
								{researchAccessLabel(item.access)}
							</span>
						</div>
						<p class="m-0 text-[0.73rem] leading-[1.4] text-muted">{msg(item.noteKey)}</p>
						{#if item.url}
							<a
								class="pill open inline-flex min-h-[1.9rem] items-center gap-[0.2rem] rounded-full border border-line px-[0.6rem] text-[0.72rem] font-extrabold text-accent no-underline [&:not(:disabled):hover]:border-accent [&:not(:disabled):hover]:text-accent"
								href={item.url}
								target="_blank"
								rel="noopener noreferrer"
							>
								<IconExternal aria-hidden="true" />
								{m.osintResearchOpen()}
							</a>
						{/if}
					</li>
				{/each}
			</ul>
		</div>

		<div class="block grid min-w-0 gap-[0.4rem] border-t border-line pt-[0.65rem]">
			<div class="section-head flex items-center gap-[0.4rem]">
				<h3 id="osint-research-log-title" class="m-0 text-[0.8rem] font-extrabold text-strong">
					{m.osintResearchLog()}
				</h3>
				<span
					class="count rounded-full bg-accent-soft px-[0.35rem] text-[0.7rem] font-extrabold text-accent tabular-nums"
					>{log.length}</span
				>
			</div>
			<p class="hint m-0 text-xs leading-[1.4] text-muted">{m.osintResearchLogHint()}</p>
			{#if resultCounts.length}
				<p class="counts m-0 flex flex-wrap gap-1">
					{#each resultCounts as item (item.result)}
						<span
							class="result-badge inline-flex items-center whitespace-nowrap rounded-full border border-line px-[0.4rem] text-[0.68rem] font-extrabold text-muted data-[result=hit]:border-[color-mix(in_srgb,var(--osint-good)_50%,var(--line))] data-[result=hit]:text-[var(--osint-good)] data-[result=collision]:border-[color-mix(in_srgb,var(--color-warning)_55%,var(--line))] data-[result=collision]:text-[color-mix(in_srgb,var(--color-warning)_75%,var(--ink))] data-[result=blocked]:border-[color-mix(in_srgb,var(--color-warning)_55%,var(--line))] data-[result=blocked]:text-[color-mix(in_srgb,var(--color-warning)_75%,var(--ink))] data-[result=disproven]:border-[color-mix(in_srgb,var(--osint-bad)_50%,var(--line))] data-[result=disproven]:text-[var(--osint-bad)]"
							data-result={item.result}
						>
							{researchResultLabel(item.result)}
							{item.count}
						</span>
					{/each}
				</p>
			{/if}

			<form
				class="log-form grid min-w-0 gap-[0.45rem] rounded-[0.65rem] border border-line bg-page-2 p-[0.55rem]"
				bind:this={form}
				onsubmit={submit}
				aria-labelledby="osint-research-log-title"
			>
				<fieldset class="results m-0 min-w-0 border-0 p-0">
					<legend class="mb-[0.2rem] p-0 text-[0.7rem] font-extrabold tracking-[0.02em] text-muted"
						>{m.osintResearchResult()}</legend
					>
					<div
						class="result-options flex flex-wrap gap-1"
						role="group"
						aria-label={m.osintResearchResult()}
					>
						{#each RESEARCH_RESULTS as option (option)}
							<button
								type="button"
								class={[
									'result-chip min-h-[1.9rem] rounded-full border px-2 text-[0.7rem] font-extrabold',
									result === option
										? option === 'hit'
											? 'border-[var(--osint-good)] bg-[color-mix(in_srgb,var(--osint-good)_12%,transparent)] text-[var(--osint-good)]'
											: option === 'disproven'
												? 'border-[var(--osint-bad)] bg-[color-mix(in_srgb,var(--osint-bad)_10%,transparent)] text-[var(--osint-bad)]'
												: 'border-[var(--color-warning)] bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)] text-[color-mix(in_srgb,var(--color-warning)_75%,var(--ink))]'
										: 'border-line bg-card text-muted'
								]}
								data-result={option}
								aria-pressed={result === option}
								onclick={() => (result = option)}
							>
								{researchResultLabel(option)}
							</button>
						{/each}
					</div>
				</fieldset>
				<label class="field grid min-w-0 gap-[0.15rem]">
					<span class="text-[0.7rem] font-extrabold tracking-[0.02em] text-muted"
						>{m.osintResearchQuery()}</span
					>
					<input
						class="min-h-[2.2rem] w-full min-w-0 rounded-[0.55rem] border border-line bg-page px-[0.55rem] py-[0.35rem] text-[0.8rem] text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent [font-family:inherit]"
						bind:this={queryInput}
						bind:value={query}
						placeholder={m.osintResearchQueryPlaceholder()}
						required
					/>
				</label>
				<label class="field grid min-w-0 gap-[0.15rem]">
					<span class="text-[0.7rem] font-extrabold tracking-[0.02em] text-muted"
						>{m.osintResearchSource()}</span
					>
					<input
						class="min-h-[2.2rem] w-full min-w-0 rounded-[0.55rem] border border-line bg-page px-[0.55rem] py-[0.35rem] text-[0.8rem] text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent [font-family:inherit]"
						bind:value={source}
						placeholder={m.osintResearchSourcePlaceholder()}
						required
					/>
				</label>
				<label class="field grid min-w-0 gap-[0.15rem]">
					<span class="text-[0.7rem] font-extrabold tracking-[0.02em] text-muted"
						>{m.osintResearchUrl()}</span
					>
					<input
						class="min-h-[2.2rem] w-full min-w-0 rounded-[0.55rem] border border-line bg-page px-[0.55rem] py-[0.35rem] text-[0.8rem] text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent [font-family:inherit]"
						bind:value={url}
						inputmode="url"
						placeholder={m.osintResearchUrlPlaceholder()}
					/>
				</label>
				<label class="field grid min-w-0 gap-[0.15rem]">
					<span class="text-[0.7rem] font-extrabold tracking-[0.02em] text-muted"
						>{m.osintResearchNote()}</span
					>
					<textarea
						class="min-h-[2.2rem] w-full min-w-0 resize-y rounded-[0.55rem] border border-line bg-page px-[0.55rem] py-[0.35rem] text-[0.8rem] leading-[1.4] text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent [font-family:inherit]"
						bind:value={note}
						rows="2"
						placeholder={m.osintResearchNotePlaceholder()}></textarea>
				</label>
				{#if repeat}
					<p
						class="repeat m-0 rounded-lg border border-[color-mix(in_srgb,var(--color-warning)_45%,var(--line))] bg-[color-mix(in_srgb,var(--color-warning)_8%,transparent)] px-2 py-[0.35rem] text-[0.72rem] font-bold text-ink"
						role="status"
					>
						{m.osintResearchRepeat({ result: researchResultLabel(repeat.result) })}
					</p>
				{/if}
				<p class="hit-hint m-0 text-[0.7rem] leading-[1.4] text-muted">
					{m.osintResearchHitHint()}
				</p>
				<button
					type="submit"
					class="primary inline-flex min-h-9 items-center justify-center gap-1 rounded-full bg-accent px-[0.85rem] text-xs font-extrabold text-accent-ink disabled:opacity-45"
					disabled={busy || !query.trim() || !source.trim()}
				>
					<IconSeal aria-hidden="true" />
					{m.osintResearchSubmit()}
				</button>
			</form>

			{#if entries.length === 0}
				<p class="empty m-0 text-[0.78rem] text-muted">{m.osintResearchLogEmpty()}</p>
			{:else}
				<ol class="entries m-0 grid list-none gap-[0.4rem] p-0">
					{#each entries as entry (entry.id)}
						<li
							class="grid min-w-0 gap-[0.2rem] rounded-[0.55rem] border border-line bg-page-2 p-[0.45rem]"
						>
							<div class="entry-head flex min-w-0 flex-wrap items-center gap-[0.3rem]">
								<span
									class="result-badge inline-flex items-center whitespace-nowrap rounded-full border border-line px-[0.4rem] text-[0.68rem] font-extrabold text-muted data-[result=hit]:border-[color-mix(in_srgb,var(--osint-good)_50%,var(--line))] data-[result=hit]:text-[var(--osint-good)] data-[result=collision]:border-[color-mix(in_srgb,var(--color-warning)_55%,var(--line))] data-[result=collision]:text-[color-mix(in_srgb,var(--color-warning)_75%,var(--ink))] data-[result=blocked]:border-[color-mix(in_srgb,var(--color-warning)_55%,var(--line))] data-[result=blocked]:text-[color-mix(in_srgb,var(--color-warning)_75%,var(--ink))] data-[result=disproven]:border-[color-mix(in_srgb,var(--osint-bad)_50%,var(--line))] data-[result=disproven]:text-[var(--osint-bad)]"
									data-result={entry.result}
								>
									{researchResultLabel(entry.result)}
								</span>
								<time
									class="ml-auto text-[0.7rem] text-muted tabular-nums"
									datetime={entry.at}
									title={entry.at}>{entry.at.slice(0, 16).replace('T', ' ')}</time
								>
							</div>
							<p
								class="entry-query m-0 text-[0.78rem] font-extrabold text-strong [overflow-wrap:anywhere]"
							>
								{entry.query}
							</p>
							<p class="entry-meta m-0 flex flex-wrap gap-[0.3rem] text-[0.72rem] text-muted">
								{#if entry.url}
									<a
										class="text-accent [overflow-wrap:anywhere]"
										href={entry.url}
										target="_blank"
										rel="noopener noreferrer"
									>
										{entry.source || entry.url}
									</a>
								{:else}
									<span>{entry.source}</span>
								{/if}
								{#if targetLabel(entry.targetId)}
									<span class="target text-muted">→ {targetLabel(entry.targetId)}</span>
								{/if}
							</p>
							{#if entry.note}
								<p
									class="entry-note m-0 text-[0.73rem] leading-[1.4] text-ink [overflow-wrap:anywhere]"
								>
									{entry.note}
								</p>
							{/if}
							<div class="entry-actions flex flex-wrap gap-1">
								{#if entry.result === 'hit'}
									{#if entry.entityId}
										<span
											class="in-graph inline-flex items-center text-[0.72rem] font-extrabold text-[var(--osint-good)]"
											>{m.osintResearchInGraph()}</span
										>
									{:else}
										<button
											type="button"
											class="pill inline-flex min-h-[1.9rem] items-center gap-[0.2rem] rounded-full border border-line px-[0.6rem] text-[0.72rem] font-extrabold text-muted no-underline [&:not(:disabled):hover]:border-accent [&:not(:disabled):hover]:text-accent disabled:opacity-50"
											disabled={busy}
											onclick={() => addEntity(entry.id)}
										>
											{m.osintResearchAddEntity()}
										</button>
									{/if}
								{/if}
								<button
									type="button"
									class="pill inline-flex min-h-[1.9rem] items-center gap-[0.2rem] rounded-full border border-line px-[0.6rem] text-[0.72rem] font-extrabold text-muted no-underline [&:not(:disabled):hover]:border-accent [&:not(:disabled):hover]:text-accent disabled:opacity-50"
									onclick={() => useEntry(entry)}
								>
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
