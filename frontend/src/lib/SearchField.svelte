<script lang="ts">
	/** The search field at the top of a list: "/" jumps to it, Escape empties it, and while
	 *  something is typed it says how much was found. */
	import type { HTMLInputAttributes } from 'svelte/elements';
	import IconSearch from '~icons/lucide/search';
	import IconX from '~icons/lucide/x';
	import { m } from './paraglide/messages.js';
	import { isTyping, shortcuts } from './shortcuts.svelte.js';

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
		if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return;
		if (isTyping(event.target) || document.querySelector('dialog[open]')) return;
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

<label class={['search-field', className]}>
	<IconSearch class="size-4 shrink-0 text-[var(--muted)]" aria-hidden="true" />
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
	/>
	{#if typed}
		{#if found}<span class="found" role="status">{found}</span>{/if}
		<button
			type="button"
			aria-label={m.searchClear()}
			onclick={() => {
				value = '';
				input?.focus();
			}}
		>
			<IconX class="size-4" aria-hidden="true" />
		</button>
	{:else}
		<kbd aria-hidden="true">/</kbd>
	{/if}
</label>

<style>
	.search-field {
		display: flex;
		min-width: 0;
		min-height: 2.875rem;
		align-items: center;
		gap: 0.6rem;
		border: 1px solid var(--line);
		border-radius: 0.9rem;
		background: var(--card);
		padding-inline: 0.9rem 0.3rem;
		cursor: text;
		transition:
			border-color 150ms ease,
			box-shadow 150ms ease;
	}
	.search-field:hover {
		border-color: color-mix(in srgb, var(--accent) 45%, var(--line));
	}
	.search-field:focus-within {
		border-color: var(--accent);
		box-shadow: 0 0 0 4px var(--ring);
	}
	input {
		min-width: 0;
		flex: 1;
		align-self: stretch;
		background: transparent;
		/* Below 16px a phone zooms into the page when the field gets the focus. */
		font-size: 1rem;
		color: var(--strong);
		outline: none;
	}
	input::placeholder {
		color: var(--muted);
		opacity: 1;
	}
	.found {
		flex-shrink: 0;
		font-size: 0.8rem;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
		color: var(--muted);
	}
	button {
		position: relative;
		display: grid;
		flex: none;
		place-items: center;
		width: 2.25rem;
		height: 2.25rem;
		border-radius: 0.65rem;
		color: var(--muted);
	}
	button::after {
		content: '';
		position: absolute;
		inset: -0.25rem;
	}
	button:hover {
		background: var(--bg-2);
		color: var(--strong);
	}
	kbd {
		margin-right: 0.6rem;
		border: 1px solid var(--line);
		border-radius: 0.4rem;
		background: var(--bg-2);
		padding: 0.05rem 0.45rem;
		font-family: inherit;
		font-size: 0.75rem;
		font-weight: 700;
		color: var(--muted);
	}
	@media (hover: none) {
		kbd {
			display: none;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.search-field {
			transition: none;
		}
	}
</style>
