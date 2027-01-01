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
	<section
		class="inspector empty grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-3 rounded-2xl border border-line bg-card p-[0.8rem] text-[0.8rem] text-muted [&>*]:min-w-0"
	>
		<p class="m-0">{m.osintInspectorEmpty()}</p>
	</section>
{:else}
	<section
		class="inspector grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-3 rounded-2xl border border-line bg-card p-[0.8rem] [&>*]:min-w-0"
		aria-labelledby="osint-inspector-title"
	>
		<header class="flex min-w-0 items-center gap-[0.45rem]">
			<span
				class="dot size-[0.6rem] shrink-0 rounded-full bg-[var(--tone)]"
				style:--tone={ENTITY_COLORS[entity.type]}
			></span>
			<h2
				id="osint-inspector-title"
				class="m-0 min-w-0 truncate text-[0.95rem] font-extrabold text-strong"
			>
				{entity.label}
			</h2>
			{#if entity.admiralty}
				<span
					class="grade ml-auto rounded-full bg-[var(--tone)] px-[0.45rem] py-[0.08rem] text-xs font-extrabold text-[#04152b] tabular-nums"
					style:--tone={admiraltyColor(entity.admiralty)}
				>
					{admiraltyCode(entity.admiralty)}
				</span>
			{/if}
		</header>

		<div
			class="group grid gap-[0.4rem] border-t border-line pt-[0.65rem] [&>*]:min-w-0 first-of-type:border-t-0 first-of-type:pt-0"
		>
			<label class="row grid gap-[0.15rem] text-xs font-bold text-muted">
				<span>{m.osintEntityLabel()}</span>
				<input
					class="min-h-[2.1rem] min-w-0 rounded-[0.55rem] border border-line bg-page px-[0.45rem] text-[0.78rem] text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
					bind:value={label}
				/>
			</label>
			<label class="row grid gap-[0.15rem] text-xs font-bold text-muted">
				<span>{m.osintEntityType()}</span>
				<select
					class="min-h-[2.1rem] min-w-0 rounded-[0.55rem] border border-line bg-page px-[0.45rem] text-[0.78rem] text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
					value={entity.type}
					onchange={changeType}
				>
					{#each ENTITY_TYPES as type}
						<option value={type}>{entityTypeLabel(type)}</option>
					{/each}
				</select>
			</label>
			<label class="row grid gap-[0.15rem] text-xs font-bold text-muted">
				<span>{m.osintNotes()}</span>
				<textarea
					class="min-h-[2.1rem] min-w-0 resize-y rounded-[0.55rem] border border-line bg-page px-[0.45rem] py-[0.4rem] text-[0.78rem] text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
					bind:value={notes}
					rows="2"
					placeholder={m.osintNotesPlaceholder()}></textarea>
			</label>
			{#each fields as field, index (index)}
				<div class="field-row flex gap-[0.3rem]">
					<input
						class="min-h-[2.1rem] min-w-0 max-w-[38%] flex-1 rounded-[0.55rem] border border-line bg-page px-[0.45rem] text-[0.78rem] text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
						bind:value={field.key}
						placeholder={m.osintFieldName()}
						aria-label={m.osintFieldName()}
					/>
					<input
						class="min-h-[2.1rem] min-w-0 flex-1 rounded-[0.55rem] border border-line bg-page px-[0.45rem] text-[0.78rem] text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
						bind:value={field.value}
						placeholder={m.osintFieldValue()}
						aria-label={m.osintFieldValue()}
					/>
					<button
						type="button"
						class="mini grid size-[1.6rem] shrink-0 place-items-center rounded-[0.45rem] text-muted hover:bg-[color-mix(in_srgb,var(--osint-bad)_12%,transparent)] hover:text-[var(--osint-bad)]"
						onclick={() => (fields = fields.filter((_, at) => at !== index))}
						aria-label={m.osintRemoveField()}
						title={m.osintRemoveField()}
					>
						<IconTrash />
					</button>
				</div>
			{/each}
			<div class="actions flex flex-wrap justify-between gap-[0.4rem]">
				<button
					type="button"
					class="quiet inline-flex min-h-[2.1rem] items-center gap-1 rounded-full border border-line px-[0.7rem] text-xs font-bold text-muted hover:border-accent hover:text-accent"
					onclick={() => (fields = [...fields, { key: '', value: '' }])}
				>
					<IconPlus />
					{m.osintAddField()}
				</button>
				<button
					type="button"
					class="primary min-h-[2.1rem] rounded-full bg-accent px-[0.85rem] text-xs font-extrabold text-accent-ink disabled:opacity-45"
					onclick={save}>{m.osintSave()}</button
				>
			</div>
		</div>

		<div data-step="grade">
			<AdmiraltyPicker
				value={entity.admiralty}
				onchange={(grade) => osint.setGrade(entity.id, grade)}
			/>
		</div>

		{#if availableTransforms.length}
			<div
				class="group grid gap-[0.4rem] border-t border-line pt-[0.65rem] [&>*]:min-w-0 first-of-type:border-t-0 first-of-type:pt-0"
			>
				<h3 class="m-0 mb-[0.4rem] text-xs font-extrabold uppercase tracking-[0.1em] text-muted">
					{m.osintTransforms()}
				</h3>
				<div class="chips flex flex-wrap gap-[0.3rem]">
					{#each availableTransforms as definition (definition.id)}
						<button
							type="button"
							class="chip inline-flex min-h-[1.9rem] items-center gap-1 rounded-full border border-line px-[0.65rem] text-xs font-bold text-muted hover:border-accent hover:bg-accent-soft hover:text-accent"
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

		<div
			class="group grid gap-[0.4rem] border-t border-line pt-[0.65rem] [&>*]:min-w-0 first-of-type:border-t-0 first-of-type:pt-0"
		>
			<h3 class="m-0 mb-[0.4rem] text-xs font-extrabold uppercase tracking-[0.1em] text-muted">
				{m.osintLookUp()}
			</h3>
			<div class="chips flex flex-wrap gap-[0.3rem]">
				{#each links as link (link.label)}
					<a
						class="chip inline-flex min-h-[1.9rem] items-center gap-1 rounded-full border border-line px-[0.65rem] text-xs font-bold text-muted hover:border-accent hover:bg-accent-soft hover:text-accent"
						href={link.url}
						target="_blank"
						rel="noopener noreferrer"
					>
						{link.label}
						<IconExternal />
					</a>
				{/each}
			</div>
		</div>

		<div
			class="group grid gap-[0.4rem] border-t border-line pt-[0.65rem] [&>*]:min-w-0 first-of-type:border-t-0 first-of-type:pt-0"
		>
			<h3 class="m-0 mb-[0.4rem] text-xs font-extrabold uppercase tracking-[0.1em] text-muted">
				{m.osintRelations()}
				<span class="small font-bold tracking-normal normal-case">{relations.length}</span>
			</h3>
			<ul class="relations grid gap-[0.3rem]">
				{#each relationRows as { edge, other } (edge.id)}
					<li
						class="flex min-w-0 flex-wrap items-center gap-[0.35rem] border-l-[3px] border-line pl-2 text-xs"
					>
						<select
							class="relation min-h-[2.1rem] min-w-0 flex-[0_1_9rem] rounded-[0.55rem] border border-[var(--tone)] bg-page px-[0.45rem] text-[0.78rem] font-extrabold text-strong focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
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
							class="other min-w-24 flex-1 truncate text-left font-bold text-strong hover:text-accent"
							onclick={() => (osint.selectedId = other?.id ?? null)}
						>
							{other?.label ?? '?'}
						</button>
						<label
							class="conf-field flex items-center gap-[0.3rem] text-xs font-bold text-muted tabular-nums"
						>
							<input
								type="range"
								class="h-6 min-h-6 w-20 min-w-0 rounded-[0.55rem] border border-line bg-page p-0 text-[0.78rem] text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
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
							class="mini grid size-[1.6rem] shrink-0 place-items-center rounded-[0.45rem] text-muted hover:bg-[color-mix(in_srgb,var(--osint-bad)_12%,transparent)] hover:text-[var(--osint-bad)]"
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
				<div class="link-form flex flex-wrap items-center gap-[0.3rem]" data-step="link">
					<select
						class="min-h-[2.1rem] min-w-24 flex-1 rounded-[0.55rem] border border-line bg-page px-[0.45rem] text-[0.78rem] text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
						bind:value={targetId}
						aria-label={m.osintLinkTarget()}
					>
						<option value="">{m.osintLinkTarget()}</option>
						{#each others as other (other.id)}
							<option value={other.id}>{other.label}</option>
						{/each}
					</select>
					<select
						class="min-h-[2.1rem] min-w-24 flex-1 rounded-[0.55rem] border border-line bg-page px-[0.45rem] text-[0.78rem] text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
						bind:value={relation}
						aria-label={m.osintRelationType()}
					>
						{#each RELATION_TYPES as type}
							<option value={type}>{relationLabel(type)}</option>
						{/each}
					</select>
					<label
						class="conf-field flex items-center gap-[0.3rem] text-xs font-bold text-muted tabular-nums"
					>
						<span>{percent(confidence)}</span>
						<input
							type="range"
							class="h-6 min-h-6 w-20 min-w-0 rounded-[0.55rem] border border-line bg-page p-0 text-[0.78rem] text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
							min="0"
							max="1"
							step="0.05"
							bind:value={confidence}
							aria-label={m.osintConfidence()}
						/>
					</label>
					<button
						type="button"
						class="primary min-h-[2.1rem] rounded-full bg-accent px-[0.85rem] text-xs font-extrabold text-accent-ink disabled:opacity-45"
						onclick={link}
						disabled={!targetId}>{m.osintLink()}</button
					>
				</div>
			{/if}
		</div>

		<div
			class="group grid gap-[0.4rem] border-t border-line pt-[0.65rem] [&>*]:min-w-0 first-of-type:border-t-0 first-of-type:pt-0"
		>
			<h3 class="m-0 mb-[0.4rem] text-xs font-extrabold uppercase tracking-[0.1em] text-muted">
				{m.osintProvenance()}
			</h3>
			<ul class="provenance grid gap-[0.3rem]">
				{#each entity.provenance as entry, index (index)}
					<li class="flex min-w-0 flex-wrap items-center gap-[0.35rem] text-xs text-muted">
						<span class="kind rounded-full bg-page-2 px-[0.35rem] py-[0.02rem] font-extrabold"
							>{originLabel(entry.kind)}</span
						>
						<span class="prov-label font-bold text-strong">{entry.label}</span>
						{#if entry.detail}<span class="detail truncate">{entry.detail}</span>{/if}
						{#if entry.confidence !== undefined}<span class="conf shrink-0 text-muted tabular-nums"
								>{percent(entry.confidence)}</span
							>{/if}
						<span class="at ml-auto tabular-nums opacity-70"
							>{entry.at.slice(0, 16).replace('T', ' ')}</span
						>
					</li>
				{/each}
			</ul>
		</div>

		<button
			type="button"
			class="danger min-h-[2.1rem] rounded-full border border-[color-mix(in_srgb,var(--osint-bad)_45%,var(--line))] text-xs font-extrabold text-[var(--osint-bad)] hover:bg-[color-mix(in_srgb,var(--osint-bad)_10%,transparent)]"
			onclick={remove}
		>
			{m.osintDeleteEntity()}
		</button>
	</section>
{/if}
