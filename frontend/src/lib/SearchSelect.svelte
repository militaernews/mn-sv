<script lang="ts">
	/**
	 * A searchable dropdown (ARIA combobox with a listbox popup) for one or many values.
	 * Type to filter (case and accents ignored), arrows/Home/End move, Enter picks, Escape closes.
	 * With `name` it renders hidden inputs, so plain form posts and superforms receive the values.
	 * Pair it with a visible `<label for={id}>`.
	 */
	import IconCheck from '~icons/lucide/check';
	import IconChevronDown from '~icons/lucide/chevron-down';
	import IconX from '~icons/lucide/x';
	import { m } from '#lib/paraglide/messages.js';
	import {
		filterOptions,
		groupOptions,
		moveActive,
		selectedOptions,
		toggleValue,
		type SelectOption
	} from './searchSelect.js';

	interface Props {
		/** Id of the text input; the visible label points here. */
		id: string;
		/** Accessible name of the option list (usually the label text). */
		label: string;
		options: SelectOption[];
		multiple?: boolean;
		/** The picked value when single ('' for none). */
		value?: string;
		/** The picked values when `multiple`. */
		values?: string[];
		/** Form field name for the hidden input(s). */
		name?: string;
		placeholder?: string;
		/** Show a clear button while something is picked. */
		clearable?: boolean;
		required?: boolean;
		disabled?: boolean;
		invalid?: boolean;
		describedby?: string;
		emptyText?: string;
		/** Heading for an option group key. */
		groupLabel?: (group: string) => string;
		onchange?: (value: string | string[]) => void;
	}

	let {
		id,
		label,
		options,
		multiple = false,
		value = $bindable(''),
		values = $bindable([]),
		name,
		placeholder,
		clearable = true,
		required = false,
		disabled = false,
		invalid = false,
		describedby,
		emptyText,
		groupLabel = (group) => group,
		onchange
	}: Props = $props();

	let open = $state(false);
	let query = $state('');
	let active = $state(-1);
	let above = $state(false);
	let root = $state<HTMLDivElement>();
	let input = $state<HTMLInputElement>();

	const listId = $derived(`${id}-list`);
	const optionId = (index: number) => `${id}-opt-${index}`;
	// The options exist only while the list is open: some lists hold hundreds of them.
	const groups = $derived(open ? groupOptions(filterOptions(options, query)) : []);
	const flat = $derived(groups.flatMap((group) => group.options));
	const picked = $derived(
		selectedOptions(options, multiple ? (values ?? []) : value ? [value] : [])
	);
	const current = $derived(multiple ? undefined : picked[0]);
	const display = $derived(open || multiple ? query : (current?.label ?? ''));
	const hasValue = $derived(picked.length > 0);
	const isSelected = (option: SelectOption) =>
		multiple ? (values ?? []).includes(option.value) : value === option.value;

	function first(): number {
		return moveActive(flat, -1, 'first');
	}

	function openList() {
		if (disabled || open) return;
		if (root) {
			const rect = root.getBoundingClientRect();
			const below = window.innerHeight - rect.bottom;
			above = below < 280 && rect.top > below;
		}
		open = true;
		query = '';
		const index = current ? flat.findIndex((option) => option.value === current.value) : -1;
		active = index >= 0 ? index : first();
	}

	function close() {
		open = false;
		query = '';
		active = -1;
	}

	function emit() {
		onchange?.(multiple ? values : value);
	}

	function choose(option: SelectOption | undefined) {
		if (!option || option.disabled) return;
		if (multiple) {
			values = toggleValue(values ?? [], option.value);
			query = '';
			active = flat.findIndex((item) => item.value === option.value);
		} else {
			value = option.value;
			close();
		}
		emit();
	}

	function remove(item: string) {
		values = (values ?? []).filter((entry) => entry !== item);
		emit();
		input?.focus();
	}

	function clear() {
		if (multiple) values = [];
		else value = '';
		emit();
		input?.focus();
	}

	function onkeydown(event: KeyboardEvent) {
		switch (event.key) {
			case 'ArrowDown':
			case 'ArrowUp':
				event.preventDefault();
				if (!open) openList();
				else if (!event.altKey) {
					active = moveActive(flat, active, event.key === 'ArrowDown' ? 'next' : 'previous');
				}
				break;
			case 'Home':
			case 'End':
				if (!open) return;
				event.preventDefault();
				active = moveActive(flat, active, event.key === 'Home' ? 'first' : 'last');
				break;
			case 'Enter':
				if (!open) return;
				event.preventDefault();
				choose(flat[active]);
				break;
			case 'Escape':
				if (!open) return;
				event.preventDefault();
				event.stopPropagation();
				close();
				break;
			case 'Tab':
				close();
				break;
			case 'Backspace':
				if (multiple && !query && values?.length) remove(values[values.length - 1]);
				break;
		}
	}

	$effect(() => {
		if (open && active >= 0) {
			document.getElementById(optionId(active))?.scrollIntoView({ block: 'nearest' });
		}
	});
</script>

{#snippet optionRow(option: SelectOption)}
	{const index = $derived(flat.indexOf(option))}
	{const selected = $derived(isSelected(option))}
	<!-- Focus stays on the input (aria-activedescendant), which handles the keyboard. -->
	<!-- svelte-ignore a11y_interactive_supports_focus, a11y_click_events_have_key_events -->
	<div
		id={optionId(index)}
		role="option"
		aria-selected={selected}
		aria-disabled={option.disabled || undefined}
		class={[
			'flex min-h-11 items-center gap-[0.6rem] rounded-[0.6rem] px-3 py-[0.4rem] text-[0.95rem]',
			selected ? 'font-bold text-strong' : 'text-ink',
			index === active &&
				'bg-accent-soft outline-1 outline-solid outline-accent [outline-offset:-1px]',
			option.disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
		]}
		onpointerdown={(event) => event.preventDefault()}
		onpointermove={() => {
			if (!option.disabled) active = index;
		}}
		onclick={() => choose(option)}
	>
		{#if option.icon}<span class="text-[1.15rem] leading-none" aria-hidden="true"
				>{option.icon}</span
			>{/if}
		<span class="min-w-0 flex-1">
			<span class="block truncate">{option.label}</span>
			{#if option.hint}<span class="block text-[0.75rem] font-normal text-muted">{option.hint}</span
				>{/if}
		</span>
		<IconCheck
			class="size-4 shrink-0 text-accent {selected ? '' : 'invisible'}"
			aria-hidden="true"
		/>
	</div>
{/snippet}

<div
	bind:this={root}
	class="relative"
	onfocusout={(event) => {
		if (!root?.contains(event.relatedTarget as Node | null)) close();
	}}
>
	<!-- A tap anywhere on the field focuses the input; the keyboard goes there directly. -->
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div
		class={[
			'flex min-h-11 w-full flex-wrap items-center gap-1.5 rounded-[var(--radius-field,0.75rem)] border bg-card py-1 pr-1.5 pl-3 text-ink transition-[border-color,box-shadow] duration-150 ease-[ease] focus-within:border-accent focus-within:shadow-[0_0_0_3px_var(--ring)] motion-reduce:transition-none',
			invalid ? 'border-error' : 'border-line',
			disabled ? 'cursor-not-allowed opacity-60' : 'cursor-text'
		]}
		onpointerdown={(event) => {
			if (event.target !== input && !(event.target as Element).closest('button')) {
				event.preventDefault();
				input?.focus();
				openList();
			}
		}}
	>
		{#if multiple}
			{#each picked as item (item.value)}
				<span
					class="inline-flex max-w-full items-center gap-[0.3rem] rounded-full bg-accent-soft py-0 pr-0 pl-[0.65rem] text-sm font-semibold text-strong"
				>
					{#if item.icon}<span aria-hidden="true">{item.icon}</span>{/if}
					<span class="truncate">{item.label}</span>
					<button
						type="button"
						class="inline-grid size-8 place-items-center rounded-full hover:bg-accent-soft hover:text-error focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
						aria-label={m.selectRemove({ label: item.label })}
						{disabled}
						onclick={() => remove(item.value)}
					>
						<IconX class="size-3.5" aria-hidden="true" />
					</button>
				</span>
			{/each}
		{:else if current?.icon && !open}
			<span class="text-[1.15rem] leading-none" aria-hidden="true">{current.icon}</span>
		{/if}
		<input
			bind:this={input}
			{id}
			type="text"
			role="combobox"
			class="min-w-[6rem] flex-1 bg-transparent px-0 py-1 text-[1rem] leading-6 text-inherit outline-none placeholder:text-muted placeholder:opacity-80"
			autocomplete="off"
			autocapitalize="off"
			spellcheck="false"
			aria-autocomplete="list"
			aria-expanded={open}
			aria-controls={listId}
			aria-activedescendant={open && active >= 0 ? optionId(active) : undefined}
			aria-invalid={invalid || undefined}
			aria-required={required || undefined}
			aria-describedby={describedby}
			placeholder={multiple && hasValue
				? ''
				: open && current
					? current.label
					: (placeholder ?? m.selectSearch())}
			value={display}
			{disabled}
			oninput={(event) => {
				const text = event.currentTarget.value;
				openList();
				query = text;
				active = first();
			}}
			onclick={openList}
			{onkeydown}
		/>
		{#if clearable && hasValue && !disabled}
			<button
				type="button"
				class="relative inline-grid size-9 shrink-0 place-items-center rounded-full text-muted after:absolute after:inset-[-0.25rem] after:content-[''] hover:bg-accent-soft hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
				aria-label={m.selectClear()}
				onclick={clear}
			>
				<IconX class="size-4" aria-hidden="true" />
			</button>
		{/if}
		<button
			type="button"
			class="relative inline-grid size-9 shrink-0 place-items-center rounded-full text-muted after:absolute after:inset-[-0.25rem] after:content-[''] hover:bg-accent-soft hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
			tabindex="-1"
			aria-hidden="true"
			{disabled}
			onpointerdown={(event) => event.preventDefault()}
			onclick={() => {
				if (open) close();
				else {
					input?.focus();
					openList();
				}
			}}
		>
			<IconChevronDown
				class="size-4 transition-transform motion-reduce:transition-none {open ? 'rotate-180' : ''}"
			/>
		</button>
	</div>

	<div
		class={[
			'absolute inset-x-0 z-40 overflow-hidden rounded-[var(--radius-box,1rem)] border border-line bg-card shadow-[0_12px_32px_-12px_rgb(0_0_0/0.35)] [&[hidden]]:hidden',
			above ? 'top-auto bottom-[calc(100%_+_0.25rem)]' : 'top-[calc(100%_+_0.25rem)]'
		]}
		hidden={!open}
	>
		<div
			id={listId}
			role="listbox"
			aria-label={label}
			aria-multiselectable={multiple || undefined}
			class="max-h-[min(18rem,45vh)] overflow-y-auto overscroll-contain p-1"
		>
			{#each groups as group, groupIndex (group.group ?? `none-${groupIndex}`)}
				{#if group.group}
					<div role="group" aria-labelledby="{id}-group-{groupIndex}">
						<div
							role="presentation"
							id="{id}-group-{groupIndex}"
							class="sticky -top-1 z-[1] bg-card pt-2 pr-3 pb-1 pl-3 text-[0.7rem] font-extrabold tracking-[0.06em] text-muted uppercase"
						>
							{groupLabel(group.group)}
						</div>
						{#each group.options as option (option.value)}
							{@render optionRow(option)}
						{/each}
					</div>
				{:else}
					{#each group.options as option (option.value)}
						{@render optionRow(option)}
					{/each}
				{/if}
			{/each}
		</div>
		{#if open && !flat.length}
			<p class="px-4 py-3 text-sm text-muted">{emptyText ?? m.selectNoResults()}</p>
		{/if}
	</div>
	<span class="sr-only" aria-live="polite">
		{open && query ? m.selectResults({ count: flat.length }) : ''}
	</span>

	{#if name}
		{#if multiple}
			{#each values ?? [] as item (item)}
				<input type="hidden" {name} value={item} />
			{/each}
		{:else}
			<input type="hidden" {name} value={value ?? ''} />
		{/if}
	{/if}
</div>
