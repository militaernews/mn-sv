<script lang="ts">
	/** Everything about one selected entity: its facts, its grade, what can be
	 *  derived from it, where to look next, and what it is linked to. */
	import { m } from '#lib/paraglide/messages.js';
	import { toasts } from '#lib/toast.svelte.js';
	import IconPlus from '~icons/lucide/plus';
	import IconTrash from '~icons/lucide/trash-2';
	import IconExternal from '~icons/lucide/external-link';
	import IconSparkles from '~icons/lucide/sparkles';
	import { admiraltyCode, admiraltyColor } from '../admiralty.js';
	import { neighboursOf } from '../graph.js';
	import { osint } from '../state.svelte.js';
	import { externalLinks } from '../toolkit.js';
	import { runTransform, transformsFor, type TransformDefinition } from '../transforms.js';
	import {
		ENTITY_COLORS,
		ENTITY_FIELDS,
		ENTITY_TYPES,
		RELATION_COLORS,
		RELATION_TYPES,
		type EntityType,
		type Finding,
		type RelationType
	} from '../types.js';
	import { entityTypeLabel, msg, originLabel, relationLabel } from '../wording.js';
	import AdmiraltyPicker from './AdmiraltyPicker.svelte';
	import FindingList from './FindingList.svelte';

	const entity = $derived(
		osint.active?.entities.find((item) => item.id === osint.selectedId) ?? null
	);
	const relations = $derived(entity ? neighboursOf(osint.active?.edges ?? [], entity.id) : []);
	const relationRows = $derived(
		relations.map(({ edge, otherId }) => ({
			edge,
			other: osint.active?.entities.find((item) => item.id === otherId)
		}))
	);
	const others = $derived((osint.active?.entities ?? []).filter((item) => item.id !== entity?.id));

	/** Edit buffers, reloaded when the selection (or its type) changes. */
	let label = $state('');
	let notes = $state('');
	let fields = $state<{ key: string; value: string }[]>([]);
	let loadedFor = $state<string | null>(null);

	$effect(() => {
		const signature = entity ? `${entity.id}:${entity.type}` : null;
		if (!signature) {
			loadedFor = null;
			return;
		}
		if (signature === loadedFor) return;
		loadedFor = signature;
		label = entity!.label;
		notes = entity!.notes;
		fields = [
			...Object.entries(entity!.fields).map(([key, value]) => ({ key, value })),
			...ENTITY_FIELDS[entity!.type]
				.filter((suggestion) => !(suggestion.key in entity!.fields))
				.map((suggestion) => ({ key: suggestion.key, value: '' }))
		];
	});

	/** Transform proposals for this entity, emptied when another one is picked. */
	let findings = $state<Finding[]>([]);
	let findingsFor = $state<string | null>(null);
	let busy = $state(false);
	let targetId = $state('');
	let relation = $state<RelationType>('related');
	let confidence = $state(0.7);

	const availableTransforms = $derived(entity ? transformsFor(entity.type) : []);
	const links = $derived(entity ? externalLinks(entity) : []);

	async function save() {
		if (!entity) return;
		const map: Record<string, string> = {};
		for (const field of fields) {
			const key = field.key.trim();
			if (key && field.value.trim()) map[key] = field.value.trim();
		}
		await osint.updateEntity(entity.id, {
			label: label.trim() || entity.label,
			notes,
			fields: map
		});
		toasts.show(m.osintSaved());
	}

	async function changeType(event: Event) {
		if (!entity) return;
		const type = (event.currentTarget as HTMLSelectElement).value as EntityType;
		await osint.updateEntity(entity.id, { type });
	}

	function run(definition: TransformDefinition) {
		if (!entity) return;
		findings = runTransform(definition, {
			id: entity.id,
			label: entity.label,
			type: entity.type,
			fields: entity.fields
		});
		findingsFor = entity.id;
	}

	async function addFinding(finding: Finding) {
		if (!entity) return;
		busy = true;
		try {
			await osint.addFinding(entity.id, finding);
			findings = findings.filter((item) => item.key !== finding.key);
		} finally {
			busy = false;
		}
	}

	async function addAllFindings() {
		if (!entity || !findings.length) return;
		busy = true;
		try {
			for (const finding of findings) await osint.addFinding(entity.id, finding);
			findings = [];
		} finally {
			busy = false;
		}
	}

	async function link() {
		if (!entity || !targetId) return;
		await osint.addEdge({ from: entity.id, to: targetId, relation, confidence });
		targetId = '';
	}

	async function remove() {
		if (!entity) return;
		const { label } = entity;
		const undo = await osint.removeEntity(entity.id);
		toasts.show(m.osintEntityRemoved({ label }), {
			action: { label: m.toastUndo(), run: undo }
		});
	}

	const percent = (value: number) => `${Math.round(value * 100)} %`;
</script>

{#if !entity}
	<section class="inspector empty">
		<p>{m.osintInspectorEmpty()}</p>
	</section>
{:else}
	<section class="inspector" aria-labelledby="osint-inspector-title">
		<header>
			<span class="dot" style:--tone={ENTITY_COLORS[entity.type]}></span>
			<h2 id="osint-inspector-title">{entity.label}</h2>
			{#if entity.admiralty}
				<span class="grade" style:--tone={admiraltyColor(entity.admiralty)}>
					{admiraltyCode(entity.admiralty)}
				</span>
			{/if}
		</header>

		<div class="group">
			<label class="row">
				<span>{m.osintEntityLabel()}</span>
				<input bind:value={label} />
			</label>
			<label class="row">
				<span>{m.osintEntityType()}</span>
				<select value={entity.type} onchange={changeType}>
					{#each ENTITY_TYPES as type}
						<option value={type}>{entityTypeLabel(type)}</option>
					{/each}
				</select>
			</label>
			<label class="row">
				<span>{m.osintNotes()}</span>
				<textarea bind:value={notes} rows="2" placeholder={m.osintNotesPlaceholder()}></textarea>
			</label>
			{#each fields as field, index (index)}
				<div class="field-row">
					<input
						bind:value={field.key}
						placeholder={m.osintFieldName()}
						aria-label={m.osintFieldName()}
					/>
					<input
						bind:value={field.value}
						placeholder={m.osintFieldValue()}
						aria-label={m.osintFieldValue()}
					/>
					<button
						type="button"
						class="mini"
						onclick={() => (fields = fields.filter((_, at) => at !== index))}
						aria-label={m.osintRemoveField()}
						title={m.osintRemoveField()}
					>
						<IconTrash />
					</button>
				</div>
			{/each}
			<div class="actions">
				<button
					type="button"
					class="quiet"
					onclick={() => (fields = [...fields, { key: '', value: '' }])}
				>
					<IconPlus />
					{m.osintAddField()}
				</button>
				<button type="button" class="primary" onclick={save}>{m.osintSave()}</button>
			</div>
		</div>

		<div data-step="grade">
			<AdmiraltyPicker
				value={entity.admiralty}
				onchange={(grade) => osint.setGrade(entity.id, grade)}
			/>
		</div>

		{#if availableTransforms.length}
			<div class="group">
				<h3>{m.osintTransforms()}</h3>
				<div class="chips">
					{#each availableTransforms as definition (definition.id)}
						<button
							type="button"
							class="chip"
							onclick={() => run(definition)}
							title={msg(definition.descriptionKey)}
						>
							<IconSparkles />
							{msg(definition.labelKey)}
						</button>
					{/each}
				</div>
				{#if findingsFor === entity.id}
					<FindingList
						{findings}
						onadd={addFinding}
						onaddAll={addAllFindings}
						{busy}
						empty={m.osintNothingFound()}
					/>
				{/if}
			</div>
		{/if}

		<div class="group">
			<h3>{m.osintLookUp()}</h3>
			<div class="chips">
				{#each links as link (link.label)}
					<a class="chip" href={link.url} target="_blank" rel="noopener noreferrer">
						{link.label}
						<IconExternal />
					</a>
				{/each}
			</div>
		</div>

		<div class="group">
			<h3>{m.osintRelations()} <span class="small">{relations.length}</span></h3>
			<ul class="relations">
				{#each relationRows as { edge, other } (edge.id)}
					<li>
						<select
							class="relation"
							style:--tone={RELATION_COLORS[edge.relation]}
							value={edge.relation}
							aria-label={`${m.osintRelationType()}: ${other?.label ?? '?'}`}
							onchange={(event) =>
								osint.updateEdge(edge.id, { relation: event.currentTarget.value as RelationType })}
						>
							{#each RELATION_TYPES as type}
								<option value={type}>{relationLabel(type)}</option>
							{/each}
						</select>
						<button
							type="button"
							class="other"
							onclick={() => (osint.selectedId = other?.id ?? null)}
						>
							{other?.label ?? '?'}
						</button>
						<label class="conf-field">
							<input
								type="range"
								min="0"
								max="1"
								step="0.05"
								value={edge.confidence}
								aria-label={`${m.osintConfidence()}: ${other?.label ?? '?'}`}
								onchange={(event) =>
									osint.updateEdge(edge.id, { confidence: event.currentTarget.valueAsNumber })}
							/>
							<span>{percent(edge.confidence)}</span>
						</label>
						<button
							type="button"
							class="mini"
							onclick={() => osint.removeEdge(edge.id)}
							aria-label={m.osintRemoveRelation()}
							title={m.osintRemoveRelation()}
						>
							<IconTrash />
						</button>
					</li>
				{/each}
			</ul>
			{#if others.length}
				<div class="link-form" data-step="link">
					<select bind:value={targetId} aria-label={m.osintLinkTarget()}>
						<option value="">{m.osintLinkTarget()}</option>
						{#each others as other (other.id)}
							<option value={other.id}>{other.label}</option>
						{/each}
					</select>
					<select bind:value={relation} aria-label={m.osintRelationType()}>
						{#each RELATION_TYPES as type}
							<option value={type}>{relationLabel(type)}</option>
						{/each}
					</select>
					<label class="conf-field">
						<span>{percent(confidence)}</span>
						<input
							type="range"
							min="0"
							max="1"
							step="0.05"
							bind:value={confidence}
							aria-label={m.osintConfidence()}
						/>
					</label>
					<button type="button" class="primary" onclick={link} disabled={!targetId}
						>{m.osintLink()}</button
					>
				</div>
			{/if}
		</div>

		<div class="group">
			<h3>{m.osintProvenance()}</h3>
			<ul class="provenance">
				{#each entity.provenance as entry, index (index)}
					<li>
						<span class="kind">{originLabel(entry.kind)}</span>
						<span class="prov-label">{entry.label}</span>
						{#if entry.detail}<span class="detail">{entry.detail}</span>{/if}
						{#if entry.confidence !== undefined}<span class="conf">{percent(entry.confidence)}</span
							>{/if}
						<span class="at">{entry.at.slice(0, 16).replace('T', ' ')}</span>
					</li>
				{/each}
			</ul>
		</div>

		<button type="button" class="danger" onclick={remove}>
			{m.osintDeleteEntity()}
		</button>
	</section>
{/if}

<style>
	.inspector {
		grid-template-columns: minmax(0, 1fr);
		display: grid;
		gap: 0.75rem;
		align-content: start;
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--card);
		padding: 0.8rem;
		min-width: 0;
	}
	.inspector.empty {
		color: var(--muted);
		font-size: 0.8rem;
	}
	/* Grid and flex items default to min-width:auto, which lets a long option
	   or input push the whole panel wider than the column. */
	.inspector > *,
	.group > * {
		min-width: 0;
	}
	.inspector.empty p {
		margin: 0;
	}
	header {
		display: flex;
		align-items: center;
		gap: 0.45rem;
		min-width: 0;
	}
	h2 {
		margin: 0;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: var(--strong);
		font-size: 0.95rem;
		font-weight: 800;
	}
	h3 {
		margin: 0 0 0.4rem;
		color: var(--muted);
		font-size: 0.75rem;
		font-weight: 800;
		letter-spacing: 0.1em;
		text-transform: uppercase;
	}
	.small {
		font-weight: 700;
		letter-spacing: 0;
		text-transform: none;
	}
	.dot {
		width: 0.6rem;
		height: 0.6rem;
		flex-shrink: 0;
		border-radius: 999px;
		background: var(--tone);
	}
	.grade {
		margin-left: auto;
		border-radius: 999px;
		background: var(--tone);
		padding: 0.08rem 0.45rem;
		color: #04152b;
		font-size: 0.75rem;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
	}
	.group {
		display: grid;
		gap: 0.4rem;
		border-top: 1px solid var(--line);
		padding-top: 0.65rem;
	}
	.group:first-of-type {
		border-top: 0;
		padding-top: 0;
	}
	.row {
		display: grid;
		gap: 0.15rem;
		color: var(--muted);
		font-size: 0.75rem;
		font-weight: 700;
	}
	input,
	select,
	textarea {
		border: 1px solid var(--line);
		border-radius: 0.55rem;
		background: var(--bg);
		color: var(--ink);
		min-height: 2.1rem;
		padding: 0 0.45rem;
		font-size: 0.78rem;
		min-width: 0;
	}
	textarea {
		padding: 0.4rem 0.45rem;
		resize: vertical;
	}
	input:focus-visible,
	select:focus-visible,
	textarea:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 1px;
	}
	.field-row {
		display: flex;
		gap: 0.3rem;
	}
	.field-row input {
		flex: 1;
	}
	.field-row input:first-child {
		max-width: 38%;
	}
	.actions {
		display: flex;
		justify-content: space-between;
		gap: 0.4rem;
		flex-wrap: wrap;
	}
	.primary {
		min-height: 2.1rem;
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
	.quiet {
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
		min-height: 2.1rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		padding: 0 0.7rem;
		color: var(--muted);
		font-size: 0.75rem;
		font-weight: 700;
	}
	.quiet:hover {
		color: var(--accent);
		border-color: var(--accent);
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 0.3rem;
	}
	.chip {
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
		min-height: 1.9rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		padding: 0 0.65rem;
		color: var(--muted);
		font-size: 0.75rem;
		font-weight: 700;
	}
	.chip:hover {
		color: var(--accent);
		border-color: var(--accent);
		background: var(--accent-soft);
	}
	.relations,
	.provenance {
		display: grid;
		gap: 0.3rem;
	}
	.relations li,
	.provenance li {
		display: flex;
		align-items: center;
		gap: 0.35rem;
		min-width: 0;
		font-size: 0.75rem;
	}
	.relations li {
		flex-wrap: wrap;
		border-left: 3px solid var(--line);
		padding-left: 0.5rem;
	}
	.relation {
		flex: 0 1 9rem;
		border-color: var(--tone);
		color: var(--strong);
		font-weight: 800;
	}
	.other {
		min-width: 6rem;
		overflow: hidden;
		flex: 1;
		color: var(--strong);
		font-weight: 700;
		text-align: left;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.other:hover {
		color: var(--accent);
	}
	.conf {
		flex-shrink: 0;
		color: var(--muted);
		font-variant-numeric: tabular-nums;
	}
	.mini {
		display: grid;
		place-items: center;
		width: 1.6rem;
		height: 1.6rem;
		flex-shrink: 0;
		border-radius: 0.45rem;
		color: var(--muted);
	}
	.mini:hover {
		color: var(--osint-bad);
		background: color-mix(in srgb, var(--osint-bad) 12%, transparent);
	}
	.link-form {
		display: flex;
		flex-wrap: wrap;
		gap: 0.3rem;
		align-items: center;
	}
	.link-form select {
		flex: 1;
		min-width: 6rem;
	}
	.conf-field {
		display: flex;
		align-items: center;
		gap: 0.3rem;
		color: var(--muted);
		font-size: 0.75rem;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
	}
	.conf-field input {
		width: 5rem;
		min-height: 1.5rem;
		padding: 0;
	}
	.provenance li {
		flex-wrap: wrap;
		color: var(--muted);
	}
	.kind {
		border-radius: 999px;
		background: var(--bg-2);
		padding: 0.02rem 0.35rem;
		font-weight: 800;
	}
	.prov-label {
		color: var(--strong);
		font-weight: 700;
	}
	.detail {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.at {
		margin-left: auto;
		font-variant-numeric: tabular-nums;
		opacity: 0.7;
	}
	.danger {
		min-height: 2.1rem;
		border: 1px solid color-mix(in srgb, var(--osint-bad) 45%, var(--line));
		border-radius: 999px;
		color: var(--osint-bad);
		font-size: 0.75rem;
		font-weight: 800;
	}
	.danger:hover {
		background: color-mix(in srgb, var(--osint-bad) 10%, transparent);
	}
</style>
