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

<section
	class="panel grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-[0.6rem] rounded-2xl border border-line bg-card p-[0.8rem]"
	aria-labelledby="osint-entities-title"
>
	<header class="flex items-center justify-between gap-2">
		<h2 id="osint-entities-title" class="m-0 text-[0.95rem] font-extrabold text-strong">
			{m.osintEntities()}
		</h2>
		<span
			class="count rounded-full bg-page-2 px-2 py-[0.05rem] text-xs font-extrabold text-muted tabular-nums"
			>{all.length}</span
		>
	</header>

	<div class="filters flex gap-[0.35rem] max-[640px]:flex-wrap">
		<input
			type="search"
			class="min-h-[2.15rem] min-w-0 flex-1 rounded-[0.6rem] border border-line bg-page px-[0.55rem] text-[0.78rem] text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
			bind:value={query}
			placeholder={m.osintSearchEntities()}
			aria-label={m.osintSearchEntities()}
		/>
		<select
			class="min-h-[2.15rem] max-w-[8.5rem] min-w-0 rounded-[0.6rem] border border-line bg-page px-[0.35rem] text-[0.78rem] text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent max-[640px]:max-w-none max-[640px]:flex-1"
			bind:value={typeFilter}
			aria-label={m.osintFilterType()}
		>
			<option value="all">{m.osintAllTypes()}</option>
			{#each typesPresent as type}
				<option value={type}>{entityTypeLabel(type)}</option>
			{/each}
		</select>
	</div>

	{#if all.length === 0}
		<p class="empty m-0 text-xs text-muted">{m.osintNoEntities()}</p>
	{:else}
		<ul class="list grid grid-cols-[minmax(0,1fr)] gap-1">
			{#each shown as entity (entity.id)}
				<li>
					<button
						type="button"
						class={[
							'flex w-full min-w-0 items-center gap-[0.45rem] rounded-[0.6rem] border px-[0.4rem] py-[0.35rem] text-left hover:bg-page-2',
							osint.selectedId === entity.id
								? 'selected border-accent bg-accent-soft'
								: 'border-transparent'
						]}
						onclick={() => (osint.selectedId = entity.id)}
					>
						<span
							class="dot size-2 shrink-0 rounded-full bg-[var(--tone)]"
							style:--tone={ENTITY_COLORS[entity.type]}
						></span>
						<span class="name min-w-0 truncate text-[0.8rem] font-bold text-strong"
							>{entity.label}</span
						>
						<span class="type ml-auto shrink-0 text-xs font-bold text-muted"
							>{entityTypeLabel(entity.type)}</span
						>
						{#if entity.admiralty}
							<span
								class="grade shrink-0 rounded-full bg-[var(--tone)] px-[0.35rem] py-[0.02rem] text-xs font-extrabold text-[#04152b] tabular-nums"
								style:--tone={admiraltyColor(entity.admiralty)}
							>
								{admiraltyCode(entity.admiralty)}
							</span>
						{/if}
					</button>
				</li>
			{:else}
				<li class="none px-[0.2rem] py-[0.3rem] text-xs text-muted">{m.osintNoMatches()}</li>
			{/each}
		</ul>
	{/if}

	<form
		class="add flex gap-[0.35rem]"
		onsubmit={(event) => {
			event.preventDefault();
			void add();
		}}
	>
		<select
			class="min-h-[2.15rem] min-w-0 rounded-[0.6rem] border border-line bg-page px-[0.35rem] text-[0.78rem] text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
			bind:value={newType}
			aria-label={m.osintEntityType()}
		>
			{#each ENTITY_TYPES as type}
				<option value={type}>{entityTypeLabel(type)}</option>
			{/each}
		</select>
		<input
			id="osint-new-label"
			class="min-h-[2.15rem] min-w-0 flex-1 rounded-[0.6rem] border border-line bg-page px-[0.55rem] text-[0.78rem] text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
			bind:value={newLabel}
			placeholder={m.osintEntityLabel()}
			aria-label={m.osintEntityLabel()}
		/>
		<button
			type="submit"
			class="grid size-[2.15rem] shrink-0 place-items-center rounded-[0.6rem] bg-accent text-accent-ink disabled:opacity-45"
			disabled={busy || !newLabel.trim()}
			aria-label={m.osintAddEntity()}
			title={m.osintAddEntity()}
		>
			<IconPlus />
		</button>
	</form>

	<details class="paste grid gap-[0.45rem]">
		<summary class="cursor-pointer text-xs font-extrabold text-accent">{m.osintPasteText()}</summary
		>
		<p class="hint m-0 text-xs leading-[1.4] text-muted">{m.osintPasteHint()}</p>
		<textarea
			class="w-full resize-y rounded-[0.6rem] border border-line bg-page px-[0.55rem] py-[0.45rem] text-[0.78rem] text-ink [font-family:var(--font-mono,ui-monospace,monospace)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
			bind:value={text}
			rows="4"
			placeholder={m.osintPastePlaceholder()}></textarea>
		<button
			type="button"
			class="extract min-h-8 justify-self-start rounded-full border border-line px-[0.8rem] text-xs font-extrabold text-accent enabled:hover:border-accent enabled:hover:bg-accent-soft disabled:opacity-45"
			onclick={extract}
			disabled={!text.trim()}
		>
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
