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

<section
	class="chain grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-[0.6rem] rounded-2xl border border-line bg-card p-[0.8rem]"
	aria-labelledby="osint-chain-title"
>
	<h2 id="osint-chain-title" class="m-0 text-[0.95rem] font-extrabold text-strong">
		{m.osintChain()}
	</h2>
	<p class="hint m-0 text-xs leading-[1.4] text-muted">{m.osintChainHint()}</p>
	<div class="pickers flex items-center gap-[0.3rem]">
		<select
			class="min-h-[2.15rem] min-w-0 flex-1 rounded-[0.55rem] border border-line bg-page px-[0.4rem] text-[0.78rem] text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
			bind:value={osint.chainFrom}
			aria-label={m.osintChainFrom()}
		>
			<option value="">{m.osintChainFrom()}</option>
			{#each entities as entity (entity.id)}
				<option value={entity.id}>{entity.label}</option>
			{/each}
		</select>
		<button
			type="button"
			class="swap grid size-[2.15rem] flex-none place-items-center rounded-[0.55rem] border border-line text-muted hover:border-accent hover:text-accent"
			onclick={swap}
			aria-label={m.osintChainSwap()}
			title={m.osintChainSwap()}
		>
			<IconSwap />
		</button>
		<select
			class="min-h-[2.15rem] min-w-0 flex-1 rounded-[0.55rem] border border-line bg-page px-[0.4rem] text-[0.78rem] text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
			bind:value={osint.chainTo}
			aria-label={m.osintChainTo()}
		>
			<option value="">{m.osintChainTo()}</option>
			{#each entities as entity (entity.id)}
				<option value={entity.id}>{entity.label}</option>
			{/each}
		</select>
	</div>

	{#if !osint.chainFrom || !osint.chainTo}
		<p class="empty m-0 text-[0.78rem] text-muted">{m.osintChainPick()}</p>
	{:else if !path}
		<p class="empty m-0 text-[0.78rem] text-muted">{m.osintChainNone()}</p>
	{:else if path.nodeIds.length === 1}
		<p class="empty m-0 text-[0.78rem] text-muted">{m.osintChainSame()}</p>
	{:else}
		<div class="summary flex flex-wrap items-center gap-[0.35rem] text-xs font-bold text-muted">
			<span>{m.osintChainHops({ count: path.steps.length })}</span>
			<span>{m.osintChainMinConfidence({ percent: percent(path.confidence) })}</span>
			{#if weakest}
				<span
					class="grade rounded-full bg-[color-mix(in_srgb,var(--tone)_18%,transparent)] px-[0.45rem] py-[0.05rem] font-extrabold text-[var(--tone)] tabular-nums"
					style:--tone={admiraltyColor(weakest)}
				>
					{m.osintChainWeakest({ code: admiraltyCode(weakest) })}
				</span>
			{:else}
				<span>{m.osintAdmiraltyUnrated()}</span>
			{/if}
		</div>

		<ol class="steps grid gap-[0.15rem]">
			{#each stops as { nodeId, entity, step }, index (nodeId)}
				<li
					class="node flex min-w-0 items-center gap-[0.4rem] rounded-[0.65rem] border border-line bg-page-2 px-[0.45rem] py-[0.35rem]"
				>
					<span
						class="index grid size-[1.15rem] flex-none place-items-center rounded-full bg-accent text-xs font-extrabold text-accent-ink"
						>{index + 1}</span
					>
					<span class="node-label min-w-0 flex-1 truncate text-[0.78rem] font-bold text-strong"
						>{entity?.label ?? nodeId}</span
					>
					<span class="type flex-none text-xs font-bold text-muted"
						>{entity ? entityTypeLabel(entity.type) : '?'}</span
					>
					{#if entity?.admiralty}
						<span
							class="grade rounded-full bg-[color-mix(in_srgb,var(--tone)_18%,transparent)] px-[0.45rem] py-[0.05rem] text-xs font-extrabold text-[var(--tone)] tabular-nums"
							style:--tone={admiraltyColor(entity.admiralty)}
						>
							{admiraltyCode(entity.admiralty)}
						</span>
					{/if}
					<span
						class="meter h-1 w-[2.2rem] flex-none overflow-hidden rounded-full bg-line"
						title={m.osintWeight()}
					>
						<span
							class="block h-full rounded-full bg-accent"
							style:width={`${Math.round(admiraltyWeight(entity?.admiralty ?? { source: 'F', credibility: 6 }) * 100)}%`}
						></span>
					</span>
				</li>
				{#if step}
					<li class="step pl-[1.4rem] text-xs font-bold text-muted tabular-nums">
						↓ {relationLabel(step.relation)} · {percent(step.confidence)}
					</li>
				{/if}
			{/each}
		</ol>

		<div class="actions flex flex-wrap gap-[0.35rem]">
			<button
				type="button"
				class="quiet inline-flex min-h-8 items-center gap-1 rounded-full border border-line px-[0.7rem] text-xs font-bold text-muted enabled:hover:border-accent enabled:hover:text-accent disabled:opacity-50"
				onclick={copy}><IconCopy /> {m.osintChainCopy()}</button
			>
			<button
				type="button"
				class="quiet inline-flex min-h-8 items-center gap-1 rounded-full border border-line px-[0.7rem] text-xs font-bold text-muted enabled:hover:border-accent enabled:hover:text-accent disabled:opacity-50"
				onclick={seal}
				disabled={busy}><IconSeal /> {m.osintChainSeal()}</button
			>
		</div>
	{/if}
</section>
