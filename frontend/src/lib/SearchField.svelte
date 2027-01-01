<script lang="ts">
	/** The search field at the top of a list: "/" jumps to it, Escape empties it, and while
	 *  something is typed it says how much was found. */
	import type { HTMLInputAttributes } from 'svelte/elements';
	import IconSearch from '~icons/lucide/search';
	import IconX from '~icons/lucide/x';
	import { m } from './paraglide/messages.js';
	import { pageKey, shortcuts } from './shortcuts.svelte.js';

	interface Props extends Omit<HTMLInputAttributes, 'value' | 'class'> {
		value?: string;
		/** What the field searches, e.g. "Search tools…". Also its accessible name. */
		label: string;
		/** The result in words, e.g. "3 of 12"; shown while something is typed. */
		found?: string;
		input?: HTMLInputElement;
		class?: string;
	}
	let {
		value = $bindable(''),
		label,
		found,
		input = $bindable(),
		class: className = '',
		onkeydown,
		...rest
	}: Props = $props();

	const typed = $derived(value.trim().length > 0);

	$effect(() => shortcuts.register([{ keys: ['/'], label: m.toolsShortcutSearch }]));

	function onWindowKeydown(event: KeyboardEvent) {
		if (pageKey(event) !== '/') return;
		event.preventDefault();
		input?.focus();
	}

	function onFieldKeydown(
		event: KeyboardEvent & { currentTarget: EventTarget & HTMLInputElement }
	) {
		onkeydown?.(event);
		if (event.defaultPrevented || event.key !== 'Escape') return;
		event.preventDefault();
		if (value) value = '';
		else input?.blur();
	}
</script>

<svelte:window onkeydown={onWindowKeydown} />

<label
	class={[
		'search-field flex min-w-0 min-h-[2.875rem] cursor-text items-center gap-[0.6rem] rounded-[0.9rem] border border-line bg-card pr-[0.3rem] pl-[0.9rem] transition-[border-color,box-shadow] duration-150 hover:border-[color-mix(in_srgb,var(--accent)_45%,var(--line))] focus-within:border-accent focus-within:shadow-[0_0_0_4px_var(--ring)] motion-reduce:transition-none',
		className
	]}
>
	<IconSearch class="size-4 shrink-0 text-muted" aria-hidden="true" />
	<input
		{...rest}
		bind:this={input}
		bind:value
		onkeydown={onFieldKeydown}
		type="text"
		role="searchbox"
		autocomplete="off"
		aria-label={label}
		placeholder={label}
		class="min-w-0 flex-1 self-stretch bg-transparent text-base text-strong outline-none placeholder:text-muted placeholder:opacity-100"
	/>
	{#if typed}
		{#if found}<span
				class="shrink-0 text-[0.8rem] font-semibold text-muted tabular-nums"
				role="status">{found}</span
			>{/if}
		<button
			type="button"
			class="relative grid size-9 flex-none cursor-pointer place-items-center rounded-[0.65rem] text-muted after:absolute after:inset-[-0.25rem] after:content-[''] hover:bg-page-2 hover:text-strong"
			aria-label={m.searchClear()}
			onclick={() => {
				value = '';
				input?.focus();
			}}
		>
			<IconX class="size-4" aria-hidden="true" />
		</button>
	{:else}
		<kbd
			aria-hidden="true"
			class="mr-[0.6rem] rounded-[0.4rem] border border-line bg-page-2 px-[0.45rem] py-[0.05rem] [font-family:inherit] text-[0.75rem] font-bold text-muted [@media(hover:none)]:hidden"
			>/</kbd
		>
	{/if}
</label>
