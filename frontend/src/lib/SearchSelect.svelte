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
		class={['ss-option', index === active && 'ss-active']}
		onpointerdown={(event) => event.preventDefault()}
		onpointermove={() => {
			if (!option.disabled) active = index;
		}}
		onclick={() => choose(option)}
	>
		{#if option.icon}<span class="ss-icon" aria-hidden="true">{option.icon}</span>{/if}
		<span class="min-w-0 flex-1">
			<span class="block truncate">{option.label}</span>
			{#if option.hint}<span class="ss-hint">{option.hint}</span>{/if}
		</span>
		<IconCheck class="ss-check size-4 shrink-0 {selected ? '' : 'invisible'}" aria-hidden="true" />
	</div>
{/snippet}

<div
	bind:this={root}
	class="ss"
	onfocusout={(event) => {
		if (!root?.contains(event.relatedTarget as Node | null)) close();
	}}
>
	<!-- A tap anywhere on the field focuses the input; the keyboard goes there directly. -->
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div
		class={['ss-field', { 'ss-invalid': invalid, 'ss-disabled': disabled }]}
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
				<span class="ss-chip">
					{#if item.icon}<span aria-hidden="true">{item.icon}</span>{/if}
					<span class="truncate">{item.label}</span>
					<button
						type="button"
						class="ss-chip-remove"
						aria-label={m.selectRemove({ label: item.label })}
						{disabled}
						onclick={() => remove(item.value)}
					>
						<IconX class="size-3.5" aria-hidden="true" />
					</button>
				</span>
			{/each}
		{:else if current?.icon && !open}
			<span class="ss-icon" aria-hidden="true">{current.icon}</span>
		{/if}
		<input
			bind:this={input}
			{id}
			type="text"
			role="combobox"
			class="ss-input"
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
			<button type="button" class="ss-button" aria-label={m.selectClear()} onclick={clear}>
				<IconX class="size-4" aria-hidden="true" />
			</button>
		{/if}
		<button
			type="button"
			class="ss-button"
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
			<IconChevronDown class="size-4 transition-transform {open ? 'rotate-180' : ''}" />
		</button>
	</div>

	<div class={['ss-popup', above && 'ss-above']} hidden={!open}>
		<div
			id={listId}
			role="listbox"
			aria-label={label}
			aria-multiselectable={multiple || undefined}
			class="ss-list"
		>
			{#each groups as group, groupIndex (group.group ?? `none-${groupIndex}`)}
				{#if group.group}
					<div role="group" aria-labelledby="{id}-group-{groupIndex}">
						<div role="presentation" id="{id}-group-{groupIndex}" class="ss-group">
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
			<p class="ss-empty">{emptyText ?? m.selectNoResults()}</p>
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

<style>
	.ss {
		position: relative;
	}
	.ss-field {
		display: flex;
		min-height: 2.75rem;
		width: 100%;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.375rem;
		border: 1px solid var(--line);
		border-radius: var(--radius-field, 0.75rem);
		background: var(--card);
		padding: 0.25rem 0.375rem 0.25rem 0.75rem;
		color: var(--ink);
		cursor: text;
		transition:
			border-color 0.15s,
			box-shadow 0.15s;
	}
	.ss-field:focus-within {
		border-color: var(--accent);
		box-shadow: 0 0 0 3px var(--ring);
	}
	.ss-invalid {
		border-color: var(--color-error, #d2544a);
	}
	.ss-disabled {
		cursor: not-allowed;
		opacity: 0.6;
	}
	.ss-input {
		min-width: 6rem;
		flex: 1;
		/* 16px keeps mobile browsers from zooming on focus. */
		font-size: 1rem;
		line-height: 1.5rem;
		background: transparent;
		color: inherit;
		outline: none;
		padding: 0.25rem 0;
	}
	.ss-input::placeholder {
		color: var(--muted);
		opacity: 0.8;
	}
	.ss-icon {
		font-size: 1.15rem;
		line-height: 1;
	}
	.ss-button {
		position: relative;
		display: inline-grid;
		place-items: center;
		width: 2.25rem;
		height: 2.25rem;
		flex-shrink: 0;
		border-radius: 999px;
		color: var(--muted);
	}
	/* 44 px for a thumb. */
	.ss-button::after {
		content: '';
		position: absolute;
		inset: -0.25rem;
	}
	.ss-button:hover {
		background: var(--accent-soft);
		color: var(--ink);
	}
	.ss-button:focus-visible,
	.ss-chip-remove:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 1px;
	}
	.ss-chip {
		display: inline-flex;
		max-width: 100%;
		align-items: center;
		gap: 0.3rem;
		border-radius: 999px;
		background: var(--accent-soft);
		color: var(--strong);
		padding: 0 0 0 0.65rem;
		font-size: 0.875rem;
		font-weight: 600;
	}
	.ss-chip-remove {
		display: inline-grid;
		place-items: center;
		width: 2rem;
		height: 2rem;
		border-radius: 999px;
	}
	.ss-chip-remove:hover {
		background: var(--accent-soft);
		color: var(--color-error, #d2544a);
	}
	.ss-popup {
		position: absolute;
		inset-inline: 0;
		top: calc(100% + 0.25rem);
		z-index: 40;
		overflow: hidden;
		border: 1px solid var(--line);
		border-radius: var(--radius-box, 1rem);
		background: var(--card);
		box-shadow: 0 12px 32px -12px rgb(0 0 0 / 0.35);
	}
	.ss-popup[hidden] {
		display: none;
	}
	.ss-above {
		top: auto;
		bottom: calc(100% + 0.25rem);
	}
	.ss-list {
		max-height: min(18rem, 45vh);
		overflow-y: auto;
		overscroll-behavior: contain;
		padding: 0.25rem;
	}
	.ss-group {
		position: sticky;
		top: -0.25rem;
		z-index: 1;
		background: var(--card);
		padding: 0.5rem 0.75rem 0.25rem;
		font-size: 0.7rem;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--muted);
	}
	.ss-option {
		display: flex;
		min-height: 2.75rem;
		cursor: pointer;
		align-items: center;
		gap: 0.6rem;
		border-radius: 0.6rem;
		padding: 0.4rem 0.75rem;
		font-size: 0.95rem;
		color: var(--ink);
	}
	.ss-option[aria-selected='true'] {
		font-weight: 700;
		color: var(--strong);
	}
	.ss-option.ss-active {
		background: var(--accent-soft);
		outline: 1px solid var(--accent);
		outline-offset: -1px;
	}
	.ss-option[aria-disabled='true'] {
		cursor: not-allowed;
		opacity: 0.5;
	}
	.ss-option :global(.ss-check) {
		color: var(--accent);
	}
	.ss-hint {
		display: block;
		font-size: 0.75rem;
		font-weight: 400;
		color: var(--muted);
	}
	.ss-empty {
		padding: 0.75rem 1rem;
		font-size: 0.875rem;
		color: var(--muted);
	}
</style>
