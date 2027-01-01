<script lang="ts">
	/** The table behind the chart. Works like a small spreadsheet: arrow keys and Enter move
	 *  between cells, and copied cells can be pasted anywhere. */
	import { tick } from 'svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { copyText, toasts } from '#lib/toast.svelte.js';
	import FilterChips from '#lib/FilterChips.svelte';
	import IconCalendar from '~icons/lucide/calendar';
	import IconClipboard from '~icons/lucide/clipboard-paste';
	import IconCopy from '~icons/lucide/copy';
	import IconFile from '~icons/lucide/file-up';
	import IconHash from '~icons/lucide/hash';
	import IconPlus from '~icons/lucide/plus';
	import IconText from '~icons/lucide/type';
	import IconTrash from '~icons/lucide/trash-2';
	import IconX from '~icons/lucide/x';
	import {
		COLUMN_TYPES,
		MAX_COLUMNS,
		MAX_ROWS,
		badCells,
		emptyTable,
		hiddenRows,
		isTrend,
		parseTable,
		pasteInto,
		seriesOf,
		tableText,
		type ChartDoc,
		type ColumnType,
		type Order,
		type Table
	} from './model.js';

	let {
		doc,
		change,
		onundo,
		onfile,
		ontable
	}: {
		doc: ChartDoc;
		change: (patch: Partial<ChartDoc>, key?: string) => void;
		onundo: () => void;
		onfile: (file: File) => void;
		/** A whole table was pasted, not just a few cells. */
		ontable: (table: Table) => void;
	} = $props();

	const table = $derived(doc.table);
	const colors = $derived(new Map(seriesOf(doc).map((one) => [one.column, one.color])));
	const bad = $derived(new Set(badCells(table).map(([row, column]) => `${row} ${column}`)));
	const hidden = $derived(hiddenRows(doc));
	const compares = $derived(!isTrend(doc.type));
	const KINDS: Record<ColumnType, { icon: typeof IconText; name: () => string }> = {
		text: { icon: IconText, name: m.chKindText },
		number: { icon: IconHash, name: m.chKindNumber },
		date: { icon: IconCalendar, name: m.chKindDate }
	};

	let sheet = $state<HTMLElement>();
	let picker = $state<HTMLInputElement>();

	const set = (next: Table, key = '') => change({ table: next }, key);
	const headName = (column: number) =>
		table.headers[column]?.trim() || (column ? m.chSeriesN({ number: column }) : m.chNames());

	function setCell(row: number, column: number, value: string) {
		const rows = table.rows.map((cells, r) =>
			r === row ? cells.map((cell, c) => (c === column ? value : cell)) : cells
		);
		set({ ...table, rows }, `cell ${row} ${column}`);
	}

	function setHeader(column: number, value: string) {
		const before = seriesOf(doc).find((one) => one.column === column)?.name;
		const headers = table.headers.map((header, c) => (c === column ? value : header));
		const next: Partial<ChartDoc> = { table: { ...table, headers } };
		// An own colour belongs to the column, not to its name.
		if (before && doc.colors[before]) {
			const { [before]: color, ...rest } = doc.colors;
			next.colors = value.trim() ? { ...rest, [value.trim()]: color } : rest;
		}
		change(next, `header ${column}`);
	}

	function nextKind(column: number) {
		const index = COLUMN_TYPES.indexOf(table.types[column]);
		const types = table.types.map((type, c) =>
			c === column ? COLUMN_TYPES[(index + 1) % COLUMN_TYPES.length] : type
		);
		set({ ...table, types });
	}

	async function focusCell(row: number, column: number) {
		await tick();
		const field = sheet?.querySelector<HTMLInputElement>(`[data-cell="${row} ${column}"]`);
		field?.focus();
		field?.select();
	}

	const blankRow = () => table.headers.map(() => '');
	function addRow() {
		if (table.rows.length >= MAX_ROWS) return;
		set({ ...table, rows: [...table.rows, blankRow()] });
		void focusCell(table.rows.length, 0);
	}
	function addColumn() {
		if (table.headers.length >= MAX_COLUMNS) return;
		const column = table.headers.length;
		set({
			headers: [...table.headers, ''],
			types: [...table.types, 'number'],
			rows: table.rows.map((row) => [...row, ''])
		});
		void focusCell(-1, column);
	}
	function removeRow(row: number) {
		const rows = table.rows.filter((_, r) => r !== row);
		change({ table: { ...table, rows: rows.length ? rows : [blankRow()] }, focus: null });
	}
	function removeColumn(column: number) {
		const without = <T,>(list: T[]) => list.filter((_, c) => c !== column);
		change({
			table: {
				headers: without(table.headers),
				types: without(table.types),
				rows: table.rows.map(without)
			},
			focus: null
		});
	}

	function onkeydown(event: KeyboardEvent) {
		const field = event.target as HTMLInputElement;
		if (!field.dataset?.cell || event.ctrlKey || event.metaKey || event.altKey) return;
		const [row, column] = field.dataset.cell.split(' ').map(Number);
		const go = (toRow: number, toColumn: number) => {
			if (toRow < -1 || toColumn < 0 || toColumn >= table.headers.length) return;
			if (toRow >= table.rows.length) return;
			event.preventDefault();
			void focusCell(toRow, toColumn);
		};
		const atStart = field.selectionStart === 0 && field.selectionEnd === field.value.length;
		if (event.key === 'Enter') {
			event.preventDefault();
			if (event.shiftKey) go(row - 1, column);
			else if (row + 1 < table.rows.length) go(row + 1, column);
			else if (table.rows.length < MAX_ROWS) {
				set({ ...table, rows: [...table.rows, blankRow()] });
				void focusCell(row + 1, column);
			}
		} else if (event.key === 'ArrowDown') go(row + 1, column);
		else if (event.key === 'ArrowUp') go(row - 1, column);
		// Left and right leave the field only when the whole text is selected.
		else if (event.key === 'ArrowRight' && atStart) go(row, column + 1);
		else if (event.key === 'ArrowLeft' && atStart) go(row, column - 1);
	}

	const isBlank = (value: Table) => value.rows.every((row) => row.every((cell) => !cell.trim()));

	function onpaste(event: ClipboardEvent) {
		const text = event.clipboardData?.getData('text/plain') ?? '';
		const cell = (event.target as HTMLElement).dataset?.cell;
		if (!cell || !/[\t\n]/.test(text.trim())) return;
		event.preventDefault();
		const [row, column] = cell.split(' ').map(Number);
		// Pasted onto the headings or into an empty table: it is a whole table.
		const whole = row < 0 || isBlank(table) ? parseTable(text) : null;
		if (whole) ontable(whole);
		else set(pasteInto(table, text, Math.max(0, row), column));
	}

	async function paste() {
		let text = '';
		try {
			text = await navigator.clipboard.readText();
		} catch {
			toasts.show(m.chPasteDenied(), { tone: 'error' });
			return;
		}
		const next = parseTable(text);
		if (next) ontable(next);
		else toasts.show(m.chPasteEmpty(), { tone: 'error' });
	}

	function clear() {
		change({ table: emptyTable(), focus: null });
		toasts.show(m.chTableCleared(), { action: { label: m.toastUndo(), run: onundo } });
		void focusCell(0, 0);
	}
</script>

<div class="tools">
	<button type="button" onclick={paste}>
		<IconClipboard class="size-4" aria-hidden="true" />{m.chPaste()}
	</button>
	<button type="button" onclick={() => picker?.click()}>
		<IconFile class="size-4" aria-hidden="true" />{m.chOpenFile()}
	</button>
	<button
		type="button"
		onclick={() => copyText(tableText(table), m.chTableCopied(), m.chCopyFailed())}
	>
		<IconCopy class="size-4" aria-hidden="true" />{m.chCopyTable()}
	</button>
	<button type="button" onclick={clear}>
		<IconTrash class="size-4" aria-hidden="true" />{m.uiClear()}
	</button>
	<input
		bind:this={picker}
		type="file"
		accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values,text/plain"
		hidden
		onchange={(event) => {
			const file = event.currentTarget.files?.[0];
			if (file) onfile(file);
			event.currentTarget.value = '';
		}}
	/>
</div>

<!-- The handlers only move the focus between the fields inside. -->
<!-- svelte-ignore a11y_no_static_element_interactions, a11y_no_noninteractive_element_interactions, a11y_no_noninteractive_tabindex -->
<div
	class="sheet"
	bind:this={sheet}
	tabindex="0"
	role="region"
	aria-label={m.chTable()}
	{onkeydown}
	{onpaste}
>
	<table>
		<caption class="sr-only">{m.chTable()}</caption>
		<thead>
			<tr>
				{#each table.headers as header, column (column)}
					{const kind = $derived(KINDS[table.types[column]])}
					<th scope="col">
						<div class="head">
							<input
								type="text"
								value={header}
								placeholder={headName(column)}
								aria-label={m.chColumnName({ number: column + 1 })}
								data-cell="-1 {column}"
								autocomplete="off"
								oninput={(event) => setHeader(column, event.currentTarget.value)}
							/>
							<div class="head-row">
								{#if colors.has(column)}
									<i style:background={colors.get(column)} aria-hidden="true"></i>
								{/if}
								{#if column > 0}
									<button
										type="button"
										class="kind"
										title={m.chKind({ name: headName(column), kind: kind.name() })}
										aria-label={m.chKind({ name: headName(column), kind: kind.name() })}
										onclick={() => nextKind(column)}
									>
										<kind.icon class="size-3.5" aria-hidden="true" />{kind.name()}
									</button>
									{#if table.headers.length > 2}
										<button
											type="button"
											class="drop"
											aria-label={m.chDeleteColumn({ name: headName(column) })}
											title={m.chDeleteColumn({ name: headName(column) })}
											onclick={() => removeColumn(column)}
										>
											<IconX class="size-3.5" aria-hidden="true" />
										</button>
									{/if}
								{/if}
							</div>
						</div>
					</th>
				{/each}
				<th class="edge">
					<button
						type="button"
						class="drop"
						disabled={table.headers.length >= MAX_COLUMNS}
						aria-label={m.chAddColumn()}
						title={m.chAddColumn()}
						onclick={addColumn}
					>
						<IconPlus class="size-4" aria-hidden="true" />
					</button>
				</th>
			</tr>
		</thead>
		<tbody>
			{#each table.rows as cells, row (row)}
				<tr>
					{#each cells as cell, column (column)}
						{const wrong = $derived(bad.has(`${row} ${column}`))}
						<td>
							<input
								type="text"
								inputmode={table.types[column] === 'number' ? 'decimal' : undefined}
								value={cell}
								class={[table.types[column] === 'number' && 'is-number', wrong && 'is-bad']}
								aria-invalid={wrong || undefined}
								aria-label={m.chCell({ column: headName(column), row: row + 1 })}
								data-cell="{row} {column}"
								autocomplete="off"
								spellcheck="false"
								oninput={(event) => setCell(row, column, event.currentTarget.value)}
							/>
						</td>
					{/each}
					<td class="edge">
						<button
							type="button"
							class="drop"
							aria-label={m.chDeleteRow({ row: row + 1 })}
							title={m.chDeleteRow({ row: row + 1 })}
							onclick={() => removeRow(row)}
						>
							<IconX class="size-3.5" aria-hidden="true" />
						</button>
					</td>
				</tr>
			{/each}
		</tbody>
	</table>
</div>
<button type="button" class="add" disabled={table.rows.length >= MAX_ROWS} onclick={addRow}>
	<IconPlus class="size-4" aria-hidden="true" />{m.chAddRow()}
</button>
<p class="hint">{m.chTableHint()}</p>

{#if compares}
	<div class="choices">
		<div>
			<h3>{m.chOrder()}</h3>
			<FilterChips
				small
				label={m.chOrder()}
				options={[
					{ id: 'entered', label: m.chOrderEntered() },
					{ id: 'largest', label: m.chOrderLargest() },
					{ id: 'name', label: m.chOrderName() }
				]}
				bind:value={() => doc.order, (order: Order) => change({ order })}
			/>
		</div>
		<div>
			<h3>{m.chLimit()}</h3>
			<FilterChips
				small
				label={m.chLimit()}
				options={['0', '5', '8', '12'].map((id) => ({
					id,
					label: id === '0' ? m.chLimitAll() : m.chLimitTop({ count: id })
				}))}
				bind:value={() => String(doc.limit), (limit: string) => change({ limit: Number(limit) })}
			/>
		</div>
		<label class="switch">
			<input
				type="checkbox"
				class="toggle toggle-sm"
				checked={doc.hideEmpty}
				onchange={(event) => change({ hideEmpty: event.currentTarget.checked })}
			/>
			<span>
				{m.chHideEmpty()}
				{#if hidden}<small>{m.chHidden({ count: hidden })}</small>{/if}
			</span>
		</label>
	</div>
{/if}

<style>
	.tools {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin-bottom: 0.85rem;
	}
	.tools button,
	.add {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.45rem;
		border: 1px solid var(--line);
		border-radius: 0.75rem;
		background: var(--card);
		padding: 0 0.85rem;
		font-size: 0.8125rem;
		font-weight: 700;
		color: var(--strong);
		transition:
			border-color 150ms ease,
			background-color 150ms ease;
	}
	.tools button:hover,
	.add:hover:not(:disabled) {
		border-color: var(--accent);
		background: var(--accent-soft);
	}
	.add {
		margin-top: 0.6rem;
		width: 100%;
		justify-content: center;
		border-style: dashed;
	}
	.add:disabled {
		opacity: 0.5;
	}
	.sheet {
		overflow: auto;
		max-height: min(34rem, 60dvh);
		border: 1px solid var(--line);
		border-radius: 0.85rem;
		background: var(--card);
		overscroll-behavior: contain;
	}
	.sheet:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 1px;
	}
	@media (max-width: 63.99rem) and (orientation: portrait),
		(max-width: 47.99rem) and (min-height: 30rem) {
		.sheet {
			max-height: max(
				12rem,
				calc(
					100dvh - var(--sticky-top) - var(--stage-height, 0px) - var(--tabrow-height, 3.5rem) -
						var(--sticky-gap) - 5.5rem
				)
			);
		}
	}
	/* Columns that continue to the right fade out until the last one is in view. */
	@supports (animation-timeline: scroll(self inline)) {
		.sheet {
			mask-image: linear-gradient(to right, #000 calc(100% - var(--sheet-fade)), transparent);
			animation: sheet-fade linear both;
			animation-timeline: scroll(self inline);
		}
	}
	@property --sheet-fade {
		syntax: '<length>';
		inherits: false;
		initial-value: 0px;
	}
	@keyframes sheet-fade {
		0%,
		80% {
			--sheet-fade: 2.5rem;
		}
	}
	table {
		width: 100%;
		border-collapse: separate;
		border-spacing: 0;
	}
	th,
	td {
		border-right: 1px solid var(--line);
		border-bottom: 1px solid var(--line);
		padding: 0;
	}
	tr > :last-child {
		border-right: 0;
	}
	tbody tr:last-child td {
		border-bottom: 0;
	}
	th {
		position: sticky;
		top: 0;
		z-index: 2;
		background: var(--bg-2);
		text-align: left;
		vertical-align: top;
	}
	/* The names stay in sight while the columns scroll sideways. */
	th:first-child,
	td:first-child {
		position: sticky;
		left: 0;
		z-index: 1;
		background: var(--card);
	}
	th:first-child {
		z-index: 3;
		background: var(--bg-2);
	}
	.sheet input {
		width: 100%;
		min-width: 5.5rem;
		min-height: 2.75rem;
		border: 0;
		background: transparent;
		padding: 0 0.65rem;
		/* Below 16 px, iPhones zoom into the field. */
		font-size: 1rem;
		color: var(--ink);
	}
	th:first-child input,
	td:first-child input {
		min-width: 8.5rem;
	}
	.sheet input:focus {
		outline: 2px solid var(--accent);
		outline-offset: -2px;
		border-radius: 0.3rem;
	}
	.sheet .is-number {
		text-align: right;
		font-variant-numeric: tabular-nums;
	}
	.sheet .is-bad {
		background: color-mix(in srgb, #e5484d 18%, transparent);
	}
	.head input {
		font-weight: 700;
	}
	.head-row {
		display: flex;
		min-height: 2rem;
		align-items: center;
		gap: 0.3rem;
		padding: 0 0.35rem 0.3rem 0.65rem;
	}
	.head-row i {
		flex: none;
		width: 0.7rem;
		height: 0.7rem;
		border-radius: 0.2rem;
	}
	.kind {
		position: relative;
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
		margin-right: auto;
		border-radius: 0.4rem;
		padding: 0.15rem 0.35rem;
		font-size: 0.75rem;
		font-weight: 500;
		color: var(--muted);
	}
	.kind:hover {
		background: var(--accent-soft);
		color: var(--accent);
	}
	.kind::after {
		content: '';
		position: absolute;
		inset: -0.55rem -0.1rem;
	}
	.drop {
		position: relative;
		display: grid;
		flex: none;
		width: 1.75rem;
		height: 1.75rem;
		place-items: center;
		border-radius: 0.5rem;
		color: var(--muted);
	}
	.drop::after {
		content: '';
		position: absolute;
		inset: -0.5rem;
	}
	.drop:hover:not(:disabled) {
		background: var(--accent-soft);
		color: var(--accent);
	}
	.drop:disabled {
		opacity: 0.4;
	}
	.edge {
		width: 2.75rem;
		padding: 0 0.4rem;
		vertical-align: middle;
	}
	th.edge {
		padding-top: 0.5rem;
		vertical-align: top;
	}
	@media (hover: hover) {
		tbody .drop {
			opacity: 0;
		}
		tbody tr:hover .drop,
		tbody tr:focus-within .drop {
			opacity: 1;
		}
	}
	.hint {
		margin-top: 0.6rem;
		font-size: 0.8125rem;
		line-height: 1.5;
		color: var(--muted);
	}
	.choices {
		display: grid;
		gap: 1rem;
		margin-top: 1.25rem;
		border-top: 1px solid var(--line);
		padding-top: 1.1rem;
	}
	h3 {
		margin-bottom: 0.45rem;
		font-size: 0.8125rem;
		font-weight: 700;
		color: var(--muted);
	}
	.switch {
		display: flex;
		min-height: 2.75rem;
		cursor: pointer;
		align-items: center;
		gap: 0.75rem;
		font-size: 0.875rem;
	}
	.switch small {
		display: block;
		font-size: 0.75rem;
		color: var(--muted);
	}
</style>
