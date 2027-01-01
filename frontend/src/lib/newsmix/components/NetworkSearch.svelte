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

<div class="relative min-w-0 flex-1">
	<label
		class="flex min-h-11 items-center gap-[0.55rem] rounded-[0.9rem] border border-line bg-card pr-[0.35rem] pl-[0.8rem] text-muted transition-[border-color,box-shadow] duration-150 ease-[ease] focus-within:border-accent focus-within:shadow-[0_0_0_3px_var(--ring)] motion-reduce:transition-none"
	>
		<IconSearch class="size-4 shrink-0" aria-hidden="true" />
		<input
			bind:this={input}
			bind:value={net.typed}
			type="text"
			class="min-w-0 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-muted pointer-fine:text-[0.9rem]"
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
				class="grid size-9 place-items-center rounded-full hover:bg-accent-soft hover:text-strong"
				aria-label={m.searchClear()}
				onclick={() => {
					net.typed = '';
					input?.focus();
				}}
			>
				<IconX class="size-4" aria-hidden="true" />
			</button>
		{:else}
			<kbd
				class="mr-[0.35rem] rounded-[0.35rem] border border-line px-[0.4rem] text-xs leading-[1.35rem] pointer-coarse:hidden"
				aria-hidden="true">/</kbd
			>
		{/if}
	</label>
	{#if typed}
		<div
			class="absolute top-[calc(100%+0.35rem)] left-0 z-20 max-h-[min(26rem,52dvh)] w-[max(100%,min(20rem,82vw))] overflow-y-auto rounded-[0.9rem] border border-line bg-card p-[0.3rem] shadow-[0_14px_34px_-14px_rgb(0_0_0/0.5)]"
		>
			<ul id="{uid}-list" role="listbox" aria-label={m.nmNetSearch()}>
				{#each list as node (node.id)}
					<!-- Focus stays in the field, which handles the keys. -->
					<!-- svelte-ignore a11y_click_events_have_key_events -->
					<li
						id="{uid}-{node.id}"
						role="option"
						aria-selected={node === active}
						class="flex min-h-11 cursor-pointer items-center gap-[0.6rem] rounded-[0.65rem] px-2 py-[0.3rem] {node ===
						active
							? 'bg-accent-soft'
							: ''}"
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
						<span
							class="grid min-w-0 flex-1 text-[0.9rem] leading-[1.3] font-[650] text-strong [&>*]:overflow-hidden [&>*]:text-ellipsis [&>*]:whitespace-nowrap"
						>
							<span>
								{#each highlightWords(node.name, net.typed) as part, i (i)}
									{#if part.hit}<mark
											class="rounded-[0.2rem] bg-[color-mix(in_srgb,var(--accent)_28%,transparent)] text-inherit"
											>{part.text}</mark
										>{:else}{part.text}{/if}
								{/each}
							</span>
							{#if node.username}
								<small class="text-xs font-normal text-muted">
									@{#each highlightWords(node.username, net.typed) as part, i (i)}
										{#if part.hit}<mark
												class="rounded-[0.2rem] bg-[color-mix(in_srgb,var(--accent)_28%,transparent)] text-inherit"
												>{part.text}</mark
											>{:else}{part.text}{/if}
									{/each}
								</small>
							{/if}
						</span>
						{#if node.subscribers != null}
							<span class="text-[0.8rem] tabular-nums text-muted"
								>{compact(node.subscribers, locale)}</span
							>
						{/if}
					</li>
				{/each}
			</ul>
			{#if !list.length}
				<p class="p-3 text-[0.85rem] leading-[1.5] text-muted">
					{m.nmNetNoMatch({ query: net.typed.trim() })}
					<a
						class="font-[650] text-accent underline underline-offset-[0.15em]"
						href="/newsmix?q={encodeURIComponent(net.typed.trim())}">{m.nmNetSearchAll()}</a
					>
				</p>
			{/if}
		</div>
	{/if}
</div>
