<script lang="ts">
	/** The proof chain: the shortest walk between two entities, both directions
	 *  allowed, with the grade of every stop. A path is only as strong as its
	 *  weakest link, so that is what the summary shows. */
	import { m } from '#lib/paraglide/messages.js';
	import { toasts } from '#lib/toast.svelte.js';
	import IconSwap from '~icons/lucide/arrow-left-right';
	import IconCopy from '~icons/lucide/copy';
	import IconSeal from '~icons/lucide/stamp';
	import { admiraltyCode, admiraltyColor, admiraltyWeight, weakestGrade } from '../admiralty.js';
	import { findProofPath, formatProofPath } from '../graph.js';
	import { osint } from '../state.svelte.js';
	import { entityTypeLabel, relationLabel } from '../wording.js';
	import type { OsintEntity } from '../types.js';

	const entities = $derived(osint.active?.entities ?? []);
	const edges = $derived(osint.active?.edges ?? []);
	const byId = $derived(new Map(entities.map((entity) => [entity.id, entity])));

	let busy = $state(false);

	// A click in the graph or the list pre-fills the free end of the chain.
	$effect(() => {
		const selected = osint.selectedId;
		if (!selected || osint.chainFrom === selected) return;
		if (!osint.chainFrom) osint.chainFrom = selected;
		else if (!osint.chainTo) osint.chainTo = selected;
	});

	const path = $derived(
		osint.chainFrom && osint.chainTo
			? findProofPath(entities, edges, osint.chainFrom, osint.chainTo)
			: null
	);
	const stops = $derived(
		path
			? path.nodeIds.map((nodeId, index) => ({
					nodeId,
					entity: byId.get(nodeId),
					step: path.steps[index]
				}))
			: []
	);
	const weakest = $derived(
		path?.weakest ?? weakestGrade(path?.nodeIds.map((id) => byId.get(id)?.admiralty) ?? [])
	);

	// The report offers the chain that was looked at last.
	$effect(() => {
		osint.lastChain = path;
	});
	const percent = (value: number) => `${Math.round(value * 100)} %`;

	function swap() {
		[osint.chainFrom, osint.chainTo] = [osint.chainTo, osint.chainFrom];
	}

	async function copy() {
		if (!path) return;
		const text = formatProofPath(path, entities, relationLabel, (entity: OsintEntity) =>
			entityTypeLabel(entity.type)
		);
		try {
			await navigator.clipboard.writeText(text);
			toasts.show(m.osintChainCopied());
		} catch {
			toasts.show(m.osintCopyFailed(), { tone: 'error' });
		}
	}

	async function seal() {
		if (!path) return;
		busy = true;
		try {
			await osint.recordChain(
				`Chain ${path.nodeIds.map((id) => byId.get(id)?.label ?? id).join(' → ')}`,
				path.nodeIds.join('>'),
				{
					nodeIds: path.nodeIds,
					steps: path.steps,
					weakest: weakest ? admiraltyCode(weakest) : null
				}
			);
			toasts.show(m.osintChainSealed());
		} finally {
			busy = false;
		}
	}
</script>

<section class="chain" aria-labelledby="osint-chain-title">
	<h2 id="osint-chain-title">{m.osintChain()}</h2>
	<p class="hint">{m.osintChainHint()}</p>
	<div class="pickers">
		<select bind:value={osint.chainFrom} aria-label={m.osintChainFrom()}>
			<option value="">{m.osintChainFrom()}</option>
			{#each entities as entity (entity.id)}
				<option value={entity.id}>{entity.label}</option>
			{/each}
		</select>
		<button
			type="button"
			class="swap"
			onclick={swap}
			aria-label={m.osintChainSwap()}
			title={m.osintChainSwap()}
		>
			<IconSwap />
		</button>
		<select bind:value={osint.chainTo} aria-label={m.osintChainTo()}>
			<option value="">{m.osintChainTo()}</option>
			{#each entities as entity (entity.id)}
				<option value={entity.id}>{entity.label}</option>
			{/each}
		</select>
	</div>

	{#if !osint.chainFrom || !osint.chainTo}
		<p class="empty">{m.osintChainPick()}</p>
	{:else if !path}
		<p class="empty">{m.osintChainNone()}</p>
	{:else if path.nodeIds.length === 1}
		<p class="empty">{m.osintChainSame()}</p>
	{:else}
		<div class="summary">
			<span>{m.osintChainHops({ count: path.steps.length })}</span>
			<span>{m.osintChainMinConfidence({ percent: percent(path.confidence) })}</span>
			{#if weakest}
				<span class="grade" style:--tone={admiraltyColor(weakest)}>
					{m.osintChainWeakest({ code: admiraltyCode(weakest) })}
				</span>
			{:else}
				<span>{m.osintAdmiraltyUnrated()}</span>
			{/if}
		</div>

		<ol class="steps">
			{#each stops as { nodeId, entity, step }, index (nodeId)}
				<li class="node">
					<span class="index">{index + 1}</span>
					<span class="label">{entity?.label ?? nodeId}</span>
					<span class="type">{entity ? entityTypeLabel(entity.type) : '?'}</span>
					{#if entity?.admiralty}
						<span class="grade" style:--tone={admiraltyColor(entity.admiralty)}>
							{admiraltyCode(entity.admiralty)}
						</span>
					{/if}
					<span class="meter" title={m.osintWeight()}>
						<span
							style:width={`${Math.round(admiraltyWeight(entity?.admiralty ?? { source: 'F', credibility: 6 }) * 100)}%`}
						></span>
					</span>
				</li>
				{#if step}
					<li class="step">
						↓ {relationLabel(step.relation)} · {percent(step.confidence)}
					</li>
				{/if}
			{/each}
		</ol>

		<div class="actions">
			<button type="button" class="quiet" onclick={copy}><IconCopy /> {m.osintChainCopy()}</button>
			<button type="button" class="quiet" onclick={seal} disabled={busy}
				><IconSeal /> {m.osintChainSeal()}</button
			>
		</div>
	{/if}
</section>

<style>
	.chain {
		grid-template-columns: minmax(0, 1fr);
		display: grid;
		gap: 0.6rem;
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
	.hint {
		margin: 0;
		color: var(--muted);
		font-size: 0.75rem;
		line-height: 1.4;
	}
	.pickers {
		display: flex;
		gap: 0.3rem;
		align-items: center;
	}
	select {
		flex: 1;
		min-width: 0;
		min-height: 2.15rem;
		border: 1px solid var(--line);
		border-radius: 0.55rem;
		background: var(--bg);
		color: var(--ink);
		padding: 0 0.4rem;
		font-size: 0.78rem;
	}
	select:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 1px;
	}
	.swap {
		display: grid;
		place-items: center;
		width: 2.15rem;
		height: 2.15rem;
		flex-shrink: 0;
		border: 1px solid var(--line);
		border-radius: 0.55rem;
		color: var(--muted);
	}
	.swap:hover {
		color: var(--accent);
		border-color: var(--accent);
	}
	.empty {
		margin: 0;
		color: var(--muted);
		font-size: 0.78rem;
	}
	.summary {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.35rem;
		color: var(--muted);
		font-size: 0.75rem;
		font-weight: 700;
	}
	.grade {
		border-radius: 999px;
		background: color-mix(in srgb, var(--tone) 18%, transparent);
		padding: 0.05rem 0.45rem;
		color: var(--tone);
		font-weight: 800;
		font-variant-numeric: tabular-nums;
	}
	.steps {
		display: grid;
		gap: 0.15rem;
	}
	.node {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		border: 1px solid var(--line);
		border-radius: 0.65rem;
		background: var(--bg-2);
		padding: 0.35rem 0.45rem;
		min-width: 0;
	}
	.index {
		display: grid;
		place-items: center;
		width: 1.15rem;
		height: 1.15rem;
		flex-shrink: 0;
		border-radius: 999px;
		background: var(--accent);
		color: var(--accent-ink);
		font-size: 0.75rem;
		font-weight: 800;
	}
	.label {
		min-width: 0;
		overflow: hidden;
		flex: 1;
		color: var(--strong);
		font-size: 0.78rem;
		font-weight: 700;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.type {
		flex-shrink: 0;
		color: var(--muted);
		font-size: 0.75rem;
		font-weight: 700;
	}
	.meter {
		width: 2.2rem;
		height: 0.25rem;
		flex-shrink: 0;
		border-radius: 999px;
		background: var(--line);
		overflow: hidden;
	}
	.meter span {
		display: block;
		height: 100%;
		border-radius: 999px;
		background: var(--accent);
	}
	.step {
		padding-left: 1.4rem;
		color: var(--muted);
		font-size: 0.75rem;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.35rem;
	}
	.quiet {
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
		min-height: 2rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		padding: 0 0.7rem;
		color: var(--muted);
		font-size: 0.75rem;
		font-weight: 700;
	}
	.quiet:hover:not(:disabled) {
		color: var(--accent);
		border-color: var(--accent);
	}
	.quiet:disabled {
		opacity: 0.5;
	}
</style>
