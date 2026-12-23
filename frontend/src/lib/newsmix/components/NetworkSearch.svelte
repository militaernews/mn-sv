<script lang="ts">
	/** Finds a channel on the map: while a name is typed the bubbles it fits to stay lit, and
	 *  picking one flies there. */
	import IconSearch from '~icons/lucide/search';
	import IconX from '~icons/lucide/x';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { highlightWords } from '#lib/highlight.js';
	import { compact } from '#lib/newsmix/format.js';
	import type { NetworkState } from '#lib/newsmix/networkState.svelte.js';
	import type { NetworkNode } from '#lib/newsmix/types.js';
	import ChannelAvatar from './ChannelAvatar.svelte';

	let { net, input = $bindable() }: { net: NetworkState; input?: HTMLInputElement } = $props();

	const uid = $props.id();
	const locale = $derived(localeState.value);
	const list = $derived(net.found.slice(0, 8));
	const typed = $derived(net.typed.trim().length > 0);
	let index = $state(0);
	const active = $derived(list[Math.min(index, list.length - 1)]);

	function choose(node: NetworkNode | undefined) {
		if (!node) return;
		net.pick(node.id, { fly: true });
		input?.blur();
	}
	function press(event: KeyboardEvent) {
		if (event.key === 'Escape') {
			event.preventDefault();
			if (net.typed) net.typed = '';
			else input?.blur();
			return;
		}
		if (!list.length) return;
		const at = Math.min(index, list.length - 1);
		if (event.key === 'ArrowDown') index = (at + 1) % list.length;
		else if (event.key === 'ArrowUp') index = (at - 1 + list.length) % list.length;
		else if (event.key === 'Enter') choose(active);
		else return;
		event.preventDefault();
	}
</script>

<div class="search">
	<label class="box">
		<IconSearch class="size-4 shrink-0" aria-hidden="true" />
		<input
			bind:this={input}
			bind:value={net.typed}
			type="text"
			placeholder={m.nmNetSearch()}
			aria-label={m.nmNetSearch()}
			autocomplete="off"
			autocapitalize="off"
			spellcheck="false"
			role="combobox"
			aria-expanded={list.length > 0}
			aria-controls="{uid}-list"
			aria-autocomplete="list"
			aria-activedescendant={active ? `${uid}-${active.id}` : undefined}
			oninput={() => (index = 0)}
			onkeydown={press}
		/>
		{#if typed}
			<button
				type="button"
				aria-label={m.searchClear()}
				onclick={() => {
					net.typed = '';
					input?.focus();
				}}
			>
				<IconX class="size-4" aria-hidden="true" />
			</button>
		{:else}
			<kbd aria-hidden="true">/</kbd>
		{/if}
	</label>
	{#if typed}
		<div class="found">
			<ul id="{uid}-list" role="listbox" aria-label={m.nmNetSearch()}>
				{#each list as node (node.id)}
					<!-- Focus stays in the field, which handles the keys. -->
					<!-- svelte-ignore a11y_click_events_have_key_events -->
					<li
						id="{uid}-{node.id}"
						role="option"
						aria-selected={node === active}
						class={{ active: node === active }}
						onpointerdown={(event) => event.preventDefault()}
						onpointermove={() => (index = list.indexOf(node))}
						onclick={() => choose(node)}
					>
						<ChannelAvatar
							username={node.username}
							name={node.name}
							avatarUrl={node.avatar}
							size="xs"
						/>
						<span class="who">
							<span>
								{#each highlightWords(node.name, net.typed) as part, i (i)}
									{#if part.hit}<mark>{part.text}</mark>{:else}{part.text}{/if}
								{/each}
							</span>
							{#if node.username}
								<small>
									@{#each highlightWords(node.username, net.typed) as part, i (i)}
										{#if part.hit}<mark>{part.text}</mark>{:else}{part.text}{/if}
									{/each}
								</small>
							{/if}
						</span>
						{#if node.subscribers != null}
							<span class="audience">{compact(node.subscribers, locale)}</span>
						{/if}
					</li>
				{/each}
			</ul>
			{#if !list.length}
				<p>
					{m.nmNetNoMatch({ query: net.typed.trim() })}
					<a href="/newsmix?q={encodeURIComponent(net.typed.trim())}">{m.nmNetSearchAll()}</a>
				</p>
			{/if}
		</div>
	{/if}
</div>

<style>
	.search {
		position: relative;
		min-width: 0;
		flex: 1;
	}
	.box {
		display: flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.55rem;
		border: 1px solid var(--line);
		border-radius: 0.9rem;
		background: var(--card);
		padding: 0 0.35rem 0 0.8rem;
		color: var(--muted);
		transition:
			border-color 150ms ease,
			box-shadow 150ms ease;
	}
	.box:focus-within {
		border-color: var(--accent);
		box-shadow: 0 0 0 3px var(--ring);
	}
	input {
		min-width: 0;
		flex: 1;
		background: none;
		/* Smaller text makes phones zoom in. */
		font-size: 1rem;
		color: var(--ink);
		outline: none;
	}
	@media (pointer: fine) {
		input {
			font-size: 0.9rem;
		}
	}
	input::placeholder {
		color: var(--muted);
	}
	.box button {
		display: grid;
		width: 2.25rem;
		height: 2.25rem;
		place-items: center;
		border-radius: 999px;
	}
	.box button:hover {
		background: var(--accent-soft);
		color: var(--strong);
	}
	kbd {
		margin-right: 0.35rem;
		border: 1px solid var(--line);
		border-radius: 0.35rem;
		padding: 0 0.4rem;
		font-size: 0.75rem;
		line-height: 1.35rem;
	}
	@media (pointer: coarse) {
		kbd {
			display: none;
		}
	}
	.found {
		position: absolute;
		z-index: 20;
		top: calc(100% + 0.35rem);
		left: 0;
		width: max(100%, min(20rem, 82vw));
		max-height: min(26rem, 52dvh);
		overflow-y: auto;
		border: 1px solid var(--line);
		border-radius: 0.9rem;
		background: var(--card);
		box-shadow: 0 14px 34px -14px rgb(0 0 0 / 0.5);
		padding: 0.3rem;
	}
	li {
		display: flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.6rem;
		border-radius: 0.65rem;
		padding: 0.3rem 0.5rem;
		cursor: pointer;
	}
	li.active {
		background: var(--accent-soft);
	}
	.who {
		display: grid;
		min-width: 0;
		flex: 1;
		font-size: 0.9rem;
		font-weight: 650;
		line-height: 1.3;
		color: var(--strong);
	}
	.who > * {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	small {
		font-size: 0.75rem;
		font-weight: 400;
		color: var(--muted);
	}
	mark {
		border-radius: 0.2rem;
		background: color-mix(in srgb, var(--accent) 28%, transparent);
		color: inherit;
	}
	.audience {
		font-size: 0.8rem;
		font-variant-numeric: tabular-nums;
		color: var(--muted);
	}
	p {
		padding: 0.75rem;
		font-size: 0.85rem;
		line-height: 1.5;
		color: var(--muted);
	}
	p a {
		font-weight: 650;
		color: var(--accent);
		text-decoration: underline;
		text-underline-offset: 0.15em;
	}
</style>
