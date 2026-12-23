<script lang="ts">
	/** The entity list: search, filter, add one by hand, or extract many from text. */
	import { m } from '#lib/paraglide/messages.js';
	import { toasts } from '#lib/toast.svelte.js';
	import IconPlus from '~icons/lucide/plus';
	import { admiraltyCode, admiraltyColor } from '../admiralty.js';
	import { osint } from '../state.svelte.js';
	import { extractFindings } from '../transforms.js';
	import { ENTITY_COLORS, ENTITY_TYPES, type EntityType, type Finding } from '../types.js';
	import { entityTypeLabel } from '../wording.js';
	import FindingList from './FindingList.svelte';

	let query = $state('');
	let typeFilter = $state<'all' | EntityType>('all');
	let newType = $state<EntityType>('person');
	let newLabel = $state('');
	let busy = $state(false);
	let text = $state('');
	let textFindings = $state<Finding[]>([]);

	const all = $derived(osint.active?.entities ?? []);
	const typesPresent = $derived([...new Set(all.map((entity) => entity.type))]);
	const shown = $derived(
		all.filter((entity) => {
			if (typeFilter !== 'all' && entity.type !== typeFilter) return false;
			const needle = query.trim().toLowerCase();
			if (!needle) return true;
			return (
				entity.label.toLowerCase().includes(needle) ||
				entity.type.includes(needle) ||
				Object.values(entity.fields).some((value) => value.toLowerCase().includes(needle))
			);
		})
	);

	async function add() {
		const label = newLabel.trim();
		if (!label || busy) return;
		busy = true;
		try {
			const entity = await osint.addEntity({ type: newType, label });
			newLabel = '';
			toasts.show(m.osintEntityAdded({ label: entity.label }));
		} finally {
			busy = false;
		}
	}

	function extract() {
		textFindings = extractFindings(text, { origin: 'text' });
	}

	async function addFinding(finding: Finding) {
		busy = true;
		try {
			await osint.addFindings([finding]);
			textFindings = textFindings.filter((item) => item.key !== finding.key);
		} finally {
			busy = false;
		}
	}

	async function addAll() {
		if (!textFindings.length) return;
		busy = true;
		try {
			const count = await osint.addFindings(textFindings);
			toasts.show(m.osintFindingsAdded({ count }));
			textFindings = [];
			text = '';
		} finally {
			busy = false;
		}
	}
</script>

<section class="panel" aria-labelledby="osint-entities-title">
	<header>
		<h2 id="osint-entities-title">{m.osintEntities()}</h2>
		<span class="count">{all.length}</span>
	</header>

	<div class="filters">
		<input
			type="search"
			bind:value={query}
			placeholder={m.osintSearchEntities()}
			aria-label={m.osintSearchEntities()}
		/>
		<select bind:value={typeFilter} aria-label={m.osintFilterType()}>
			<option value="all">{m.osintAllTypes()}</option>
			{#each typesPresent as type}
				<option value={type}>{entityTypeLabel(type)}</option>
			{/each}
		</select>
	</div>

	{#if all.length === 0}
		<p class="empty">{m.osintNoEntities()}</p>
	{:else}
		<ul class="list">
			{#each shown as entity (entity.id)}
				<li>
					<button
						type="button"
						class={osint.selectedId === entity.id ? 'selected' : ''}
						onclick={() => (osint.selectedId = entity.id)}
					>
						<span class="dot" style:--tone={ENTITY_COLORS[entity.type]}></span>
						<span class="name">{entity.label}</span>
						<span class="type">{entityTypeLabel(entity.type)}</span>
						{#if entity.admiralty}
							<span class="grade" style:--tone={admiraltyColor(entity.admiralty)}>
								{admiraltyCode(entity.admiralty)}
							</span>
						{/if}
					</button>
				</li>
			{:else}
				<li class="none">{m.osintNoMatches()}</li>
			{/each}
		</ul>
	{/if}

	<form
		class="add"
		onsubmit={(event) => {
			event.preventDefault();
			void add();
		}}
	>
		<select bind:value={newType} aria-label={m.osintEntityType()}>
			{#each ENTITY_TYPES as type}
				<option value={type}>{entityTypeLabel(type)}</option>
			{/each}
		</select>
		<input
			id="osint-new-label"
			bind:value={newLabel}
			placeholder={m.osintEntityLabel()}
			aria-label={m.osintEntityLabel()}
		/>
		<button
			type="submit"
			disabled={busy || !newLabel.trim()}
			aria-label={m.osintAddEntity()}
			title={m.osintAddEntity()}
		>
			<IconPlus />
		</button>
	</form>

	<details class="paste">
		<summary>{m.osintPasteText()}</summary>
		<p class="hint">{m.osintPasteHint()}</p>
		<textarea bind:value={text} rows="4" placeholder={m.osintPastePlaceholder()}></textarea>
		<button type="button" class="extract" onclick={extract} disabled={!text.trim()}>
			{m.osintExtract()}
		</button>
		<FindingList
			findings={textFindings}
			onadd={addFinding}
			onaddAll={addAll}
			{busy}
			empty={text.trim() ? m.osintNothingFound() : ''}
		/>
	</details>
</section>

<style>
	.panel {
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
	header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
	}
	h2 {
		margin: 0;
		color: var(--strong);
		font-size: 0.95rem;
		font-weight: 800;
	}
	.count {
		border-radius: 999px;
		background: var(--bg-2);
		padding: 0.05rem 0.5rem;
		color: var(--muted);
		font-size: 0.75rem;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
	}
	.filters,
	.add {
		display: flex;
		gap: 0.35rem;
	}
	input,
	select,
	textarea {
		border: 1px solid var(--line);
		border-radius: 0.6rem;
		background: var(--bg);
		color: var(--ink);
		min-width: 0;
		font-size: 0.78rem;
	}
	input {
		flex: 1;
		min-height: 2.15rem;
		padding: 0 0.55rem;
	}
	.filters select {
		max-width: 8.5rem;
	}
	select {
		min-height: 2.15rem;
		padding: 0 0.35rem;
	}
	textarea {
		width: 100%;
		padding: 0.45rem 0.55rem;
		resize: vertical;
		font-family: var(--font-mono, ui-monospace, monospace);
	}
	input:focus-visible,
	select:focus-visible,
	textarea:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 1px;
	}
	.list {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.25rem;
		max-height: 24rem;
		overflow: auto;
		padding-right: 0.15rem;
	}
	.list button {
		display: flex;
		align-items: center;
		gap: 0.45rem;
		width: 100%;
		border: 1px solid transparent;
		border-radius: 0.6rem;
		padding: 0.35rem 0.4rem;
		text-align: left;
		min-width: 0;
	}
	.list button:hover {
		background: var(--bg-2);
	}
	.list button.selected {
		border-color: var(--accent);
		background: var(--accent-soft);
	}
	.dot {
		width: 0.5rem;
		height: 0.5rem;
		flex-shrink: 0;
		border-radius: 999px;
		background: var(--tone);
	}
	.name {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: var(--strong);
		font-size: 0.8rem;
		font-weight: 700;
	}
	.type {
		flex-shrink: 0;
		margin-left: auto;
		color: var(--muted);
		font-size: 0.75rem;
		font-weight: 700;
	}
	.grade {
		flex-shrink: 0;
		border-radius: 999px;
		background: var(--tone);
		padding: 0.02rem 0.35rem;
		color: #04152b;
		font-size: 0.75rem;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
	}
	.none {
		color: var(--muted);
		font-size: 0.75rem;
		padding: 0.3rem 0.2rem;
	}
	.add input {
		flex: 1;
	}
	.add button {
		display: grid;
		place-items: center;
		width: 2.15rem;
		height: 2.15rem;
		flex-shrink: 0;
		border-radius: 0.6rem;
		background: var(--accent);
		color: var(--accent-ink);
	}
	.add button:disabled {
		opacity: 0.45;
	}
	.paste summary {
		cursor: pointer;
		color: var(--accent);
		font-size: 0.75rem;
		font-weight: 800;
	}
	.paste {
		display: grid;
		gap: 0.45rem;
	}
	.hint {
		margin: 0;
		color: var(--muted);
		font-size: 0.75rem;
		line-height: 1.4;
	}
	.extract {
		justify-self: start;
		min-height: 2rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		padding: 0 0.8rem;
		color: var(--accent);
		font-size: 0.75rem;
		font-weight: 800;
	}
	.extract:hover:not(:disabled) {
		border-color: var(--accent);
		background: var(--accent-soft);
	}
	.extract:disabled {
		opacity: 0.45;
	}
	.empty {
		margin: 0;
		color: var(--muted);
		font-size: 0.75rem;
	}
	@media (max-width: 640px) {
		.filters {
			flex-wrap: wrap;
		}
		.filters select {
			max-width: none;
			flex: 1;
		}
	}
</style>
