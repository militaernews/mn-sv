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
	const toolBtn =
		'inline-flex min-h-11 items-center gap-[0.45rem] rounded-xl border border-line bg-card px-[0.85rem] text-[0.8125rem] font-bold text-strong transition-[border-color,background-color] duration-150 enabled:hover:border-accent enabled:hover:bg-accent-soft';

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

<div class="tools mb-[0.85rem] flex flex-wrap gap-2">
	<button type="button" class={toolBtn} onclick={paste}>
		<IconClipboard class="size-4" aria-hidden="true" />{m.chPaste()}
	</button>
	<button type="button" class={toolBtn} onclick={() => picker?.click()}>
		<IconFile class="size-4" aria-hidden="true" />{m.chOpenFile()}
	</button>
	<button
		type="button"
		class={toolBtn}
		onclick={() => copyText(tableText(table), m.chTableCopied(), m.chCopyFailed())}
	>
		<IconCopy class="size-4" aria-hidden="true" />{m.chCopyTable()}
	</button>
	<button type="button" class={toolBtn} onclick={clear}>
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
	class="sheet max-h-[min(34rem,60dvh)] overflow-auto overscroll-contain rounded-[0.85rem] border border-line bg-card focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-1 [@media(max-width:63.99rem)_and_(orientation:portrait)]:max-h-[max(12rem,calc(100dvh_-_var(--sticky-top)_-_var(--stage-height,0px)_-_var(--tabrow-height,3.5rem)_-_var(--sticky-gap)_-_5.5rem))] [@media(max-width:47.99rem)_and_(min-height:30rem)]:max-h-[max(12rem,calc(100dvh_-_var(--sticky-top)_-_var(--stage-height,0px)_-_var(--tabrow-height,3.5rem)_-_var(--sticky-gap)_-_5.5rem))] supports-[animation-timeline:scroll(self_inline)]:[mask-image:linear-gradient(to_right,#000_calc(100%_-_var(--sheet-fade)),transparent)] supports-[animation-timeline:scroll(self_inline)]:animate-[sheet-fade_linear_both] supports-[animation-timeline:scroll(self_inline)]:[animation-timeline:scroll(self_inline)]"
	bind:this={sheet}
	tabindex="0"
	role="region"
	aria-label={m.chTable()}
	{onkeydown}
	{onpaste}
>
	<table class="w-full border-separate border-spacing-0">
		<caption class="sr-only">{m.chTable()}</caption>
		<thead>
			<tr>
				{#each table.headers as header, column (column)}
					{const kind = $derived(KINDS[table.types[column]])}
					<th
						scope="col"
						class="sticky top-0 z-[2] border-r border-b border-line bg-page-2 p-0 text-left align-top first:left-0 first:z-[3] last:border-r-0"
					>
						<div class="head">
							<input
								type="text"
								value={header}
								placeholder={headName(column)}
								aria-label={m.chColumnName({ number: column + 1 })}
								data-cell="-1 {column}"
								autocomplete="off"
								class="min-h-11 w-full min-w-[5.5rem] rounded-none border-0 bg-transparent px-[0.65rem] text-base font-bold text-ink focus:rounded-[0.3rem] focus:outline-2 focus:outline-offset-[-2px] focus:outline-accent [th:first-child_&]:min-w-[8.5rem]"
								oninput={(event) => setHeader(column, event.currentTarget.value)}
							/>
							<div
								class="head-row flex min-h-8 items-center gap-[0.3rem] pr-[0.35rem] pb-[0.3rem] pl-[0.65rem]"
							>
								{#if colors.has(column)}
									<i
										class="size-[0.7rem] flex-none rounded-[0.2rem]"
										style:background={colors.get(column)}
										aria-hidden="true"
									></i>
								{/if}
								{#if column > 0}
									<button
										type="button"
										class="kind relative mr-auto inline-flex items-center gap-1 rounded-[0.4rem] px-[0.35rem] py-[0.15rem] text-xs font-medium text-muted after:absolute after:inset-x-[-0.1rem] after:inset-y-[-0.55rem] after:content-[''] hover:bg-accent-soft hover:text-accent"
										title={m.chKind({ name: headName(column), kind: kind.name() })}
										aria-label={m.chKind({ name: headName(column), kind: kind.name() })}
										onclick={() => nextKind(column)}
									>
										<kind.icon class="size-3.5" aria-hidden="true" />{kind.name()}
									</button>
									{#if table.headers.length > 2}
										<button
											type="button"
											class="drop relative grid size-7 flex-none place-items-center rounded-lg text-muted after:absolute after:inset-[-0.5rem] after:content-[''] enabled:hover:bg-accent-soft enabled:hover:text-accent disabled:opacity-40"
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
				<th
					scope="col"
					class="edge sticky top-0 z-[2] w-11 border-b border-line bg-page-2 px-[0.4rem] pt-2 text-left align-top last:border-r-0"
				>
					<button
						type="button"
						class="drop relative grid size-7 flex-none place-items-center rounded-lg text-muted after:absolute after:inset-[-0.5rem] after:content-[''] enabled:hover:bg-accent-soft enabled:hover:text-accent disabled:opacity-40"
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
				<tr class="group">
					{#each cells as cell, column (column)}
						{const wrong = $derived(bad.has(`${row} ${column}`))}
						<td
							class="border-r border-b border-line p-0 [tr:last-child_&]:border-b-0 first:sticky first:left-0 first:z-[1] first:bg-card last:border-r-0"
						>
							<input
								type="text"
								inputmode={table.types[column] === 'number' ? 'decimal' : undefined}
								value={cell}
								class={[
									'min-h-11 w-full min-w-[5.5rem] rounded-none border-0 px-[0.65rem] text-base text-ink focus:rounded-[0.3rem] focus:outline-2 focus:outline-offset-[-2px] focus:outline-accent [td:first-child_&]:min-w-[8.5rem]',
									wrong
										? 'is-bad bg-[color-mix(in_srgb,#e5484d_18%,transparent)]'
										: 'bg-transparent',
									table.types[column] === 'number' && 'is-number text-right tabular-nums'
								]}
								aria-invalid={wrong || undefined}
								aria-label={m.chCell({ column: headName(column), row: row + 1 })}
								data-cell="{row} {column}"
								autocomplete="off"
								spellcheck="false"
								oninput={(event) => setCell(row, column, event.currentTarget.value)}
							/>
						</td>
					{/each}
					<td
						class="edge w-11 border-r border-b border-line p-0 px-[0.4rem] align-middle [tr:last-child_&]:border-b-0 last:border-r-0"
					>
						<button
							type="button"
							class="drop relative grid size-7 flex-none place-items-center rounded-lg text-muted after:absolute after:inset-[-0.5rem] after:content-[''] enabled:hover:bg-accent-soft enabled:hover:text-accent [@media(hover:hover)]:opacity-0 group-hover:opacity-100! group-focus-within:opacity-100!"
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
<button
	type="button"
	class="add mt-[0.6rem] inline-flex min-h-11 w-full items-center justify-center gap-[0.45rem] rounded-xl border border-dashed border-line bg-card px-[0.85rem] text-[0.8125rem] font-bold text-strong transition-[border-color,background-color] duration-150 enabled:hover:border-accent enabled:hover:bg-accent-soft disabled:opacity-50"
	disabled={table.rows.length >= MAX_ROWS}
	onclick={addRow}
>
	<IconPlus class="size-4" aria-hidden="true" />{m.chAddRow()}
</button>
<p class="hint mt-[0.6rem] text-[0.8125rem] leading-[1.5] text-muted">{m.chTableHint()}</p>

{#if compares}
	<div class="choices mt-5 grid gap-4 border-t border-line pt-[1.1rem]">
		<div>
			<h3 class="mb-[0.45rem] text-[0.8125rem] font-bold text-muted">{m.chOrder()}</h3>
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
			<h3 class="mb-[0.45rem] text-[0.8125rem] font-bold text-muted">{m.chLimit()}</h3>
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
		<label class="switch flex min-h-11 cursor-pointer items-center gap-3 text-sm">
			<input
				type="checkbox"
				class="toggle toggle-sm"
				checked={doc.hideEmpty}
				onchange={(event) => change({ hideEmpty: event.currentTarget.checked })}
			/>
			<span>
				{m.chHideEmpty()}
				{#if hidden}<small class="block text-xs text-muted">{m.chHidden({ count: hidden })}</small
					>{/if}
			</span>
		</label>
	</div>
{/if}

<style>
	/* Columns that continue to the right fade out until the last one is in view. */
	@property --sheet-fade {
		syntax: '<length>';
		inherits: false;
		initial-value: 0px;
	}
	@keyframes -global-sheet-fade {
		0%,
		80% {
			--sheet-fade: 2.5rem;
		}
	}
</style>
