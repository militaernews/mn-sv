<script lang="ts">
	/** The first step of sending a channel in: one field for whatever is at hand, and right below it
	 *  what Newsmix already knows about the channel. */
	import { onMount } from 'svelte';
	import { prefersReducedMotion } from 'svelte/motion';
	import { slide } from 'svelte/transition';
	import IconCircleAlert from '~icons/lucide/circle-alert';
	import IconCircleCheck from '~icons/lucide/circle-check';
	import IconClipboard from '~icons/lucide/clipboard-paste';
	import IconLink from '~icons/lucide/link';
	import IconLoader from '~icons/lucide/loader-circle';
	import IconSparkles from '~icons/lucide/sparkles';
	import IconX from '~icons/lucide/x';
	import { localeState } from '#lib/locale.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import ChannelRows from '../components/ChannelRows.svelte';
	import { full } from '../format.js';
	import type { Identity } from './lookup.js';
	import type { Lookup } from './lookup.svelte.js';

	interface Props {
		text: string;
		lookup: Lookup;
		values: Identity;
		canModerate: boolean;
		/** The text is a name, not a link or an id. */
		words: boolean;
		/** Only the handle belongs to the listed channel; the text says so. */
		clash: string | null;
		/** The text has changed. */
		onread: () => void;
		onname: (name: string) => void;
	}
	let {
		text = $bindable(''),
		lookup,
		values,
		canModerate,
		words,
		clash,
		onread,
		onname
	}: Props = $props();

	let input = $state<HTMLInputElement>();
	let canPaste = $state(false);
	onMount(() => (canPaste = 'clipboard' in navigator && 'readText' in navigator.clipboard));

	const n = (value: number) => full(value, localeState.value);
	const found = $derived(lookup.found);
	const name = $derived(text.trim());
	/** One word could be a handle as well. */
	const handle = $derived(words && /^[a-z]\w{4,31}$/i.test(name) ? `@${name}` : null);
	const unused = $derived(values.channelName !== name);
	const duration = $derived(prefersReducedMotion.current ? 0 : 180);

	const answer = $derived.by(() => {
		if (lookup.phase === 'failed') return { tone: 'bad', text: m.nmFindFailed() };
		if (!found) return null;
		if (found.own) return { tone: 'bad', text: m.nmFindOwn() };
		if (clash) return { tone: 'bad', text: clash };
		if (found.listed) return { tone: 'good', text: m.nmFindListed() };
		if (found.seen) {
			const known = { channels: n(found.citedBy), times: n(found.citations) };
			return { tone: 'known', text: `${m.nmFindSeen(known)} ${m.nmFindFilled()}` };
		}
		if (values.username || values.channelId) {
			const open = values.channelId ? '' : ` ${m.nmFindNeedsId()}`;
			return { tone: 'plain', text: m.nmFindNew() + open };
		}
		if (!words) return null;
		return {
			tone: 'plain',
			text: found.similar.length ? m.nmFindSimilar() : m.nmFindNoName({ name })
		};
	});
	const rows = $derived(found ? (found.listed ? [found.listed] : found.similar) : []);

	async function paste() {
		try {
			text = (await navigator.clipboard.readText()).trim().slice(0, 300);
			onread();
		} catch {
			// Not allowed: the field is ready to paste by hand.
		}
		input?.focus();
	}
	function put(value: string) {
		text = value;
		onread();
		input?.focus();
	}
</script>

<section aria-labelledby="nm-find-title">
	<h2 id="nm-find-title"><label for="nm-find">{m.nmFindTitle()}</label></h2>
	<p class="lead" id="nm-find-hint">{m.nmFindHint()}</p>
	<div class="bar">
		{#if lookup.phase === 'busy'}
			<IconLoader class="lead-icon size-5 animate-spin" aria-hidden="true" />
		{:else}
			<IconLink class="lead-icon size-5" aria-hidden="true" />
		{/if}
		<input
			bind:this={input}
			id="nm-find"
			type="text"
			autocomplete="off"
			autocapitalize="none"
			autocorrect="off"
			spellcheck="false"
			enterkeyhint="search"
			placeholder="https://t.me/…"
			aria-describedby="nm-find-hint"
			bind:value={text}
			oninput={onread}
			onkeydown={(event) => {
				// Looks it up; the form is sent with its own button.
				if (event.key === 'Enter' && !event.isComposing) event.preventDefault();
			}}
		/>
		{#if text}
			<button type="button" class="round" aria-label={m.uiClear()} onclick={() => put('')}>
				<IconX class="size-5" aria-hidden="true" />
			</button>
		{:else if canPaste}
			<button type="button" class="nm-pill is-small" onclick={paste}>
				<IconClipboard class="size-4" aria-hidden="true" />{m.convPaste()}
			</button>
		{/if}
	</div>

	<div id="nm-find-answer" role="status" tabindex="-1">
		{#if answer}
			<p class={['answer', answer.tone]} transition:slide={{ duration }}>
				{#if answer.tone === 'bad'}
					<IconCircleAlert class="size-5" aria-hidden="true" />
				{:else if answer.tone === 'good'}
					<IconCircleCheck class="size-5" aria-hidden="true" />
				{:else if answer.tone === 'known'}
					<IconSparkles class="size-5" aria-hidden="true" />
				{/if}
				{answer.text}
			</p>
		{/if}
	</div>
	{#if rows.length && !found?.own}
		<div class="rows" transition:slide={{ duration }}>
			{#if found?.seen || (!found?.listed && !words)}<p class="ask">{m.nmFindSimilar()}</p>{/if}
			<ChannelRows channels={rows} />
		</div>
	{/if}
	{#if found?.listed}
		<a class="nm-pill" href="/newsmix/channel/{found.listed.channelId}/edit">
			{canModerate ? m.nmEdit() : m.nmSuggestEdit()}
		</a>
	{:else if words && found && !values.username && !values.channelId && (unused || handle)}
		<div class="use">
			{#if unused}
				<button
					type="button"
					class="nm-pill"
					onclick={() => {
						onname(name);
						input?.focus();
					}}
				>
					{m.nmFindAsName()}
				</button>
			{/if}
			{#if handle}
				<button type="button" class="nm-pill" onclick={() => put(handle)}>
					{m.nmFindAsHandle({ handle })}
				</button>
			{/if}
		</div>
	{/if}
</section>

<style>
	.lead {
		margin-top: 0.15rem;
		font-size: 0.875rem;
		line-height: 1.45;
		color: var(--muted);
	}
	.bar {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		margin-top: 0.75rem;
		border: 1.5px solid var(--line);
		border-radius: 1rem;
		background: var(--card);
		padding: 0.25rem 0.4rem 0.25rem 0.9rem;
		transition:
			border-color 150ms ease,
			box-shadow 150ms ease;
	}
	.bar:focus-within {
		border-color: var(--accent);
		box-shadow: 0 0 0 3px var(--ring);
	}
	.bar > :global(.lead-icon) {
		flex: none;
		color: var(--muted);
	}
	input {
		min-width: 0;
		min-height: 2.9rem;
		flex: 1;
		background: transparent;
		font-size: 1.05rem;
		color: var(--ink);
		outline: none;
	}
	input::placeholder {
		color: var(--muted);
		opacity: 0.8;
	}
	.round {
		display: grid;
		width: 2.75rem;
		height: 2.75rem;
		flex: none;
		place-items: center;
		border-radius: 999px;
		color: var(--muted);
	}
	.round:hover {
		background: var(--accent-soft);
		color: var(--ink);
	}
	.answer {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		margin-top: 0.75rem;
		font-size: 0.9rem;
		font-weight: 600;
		line-height: 1.45;
		color: var(--ink);
	}
	.answer > :global(svg) {
		flex: none;
		color: var(--accent);
	}
	.answer.good > :global(svg) {
		color: color-mix(in srgb, var(--color-success) 62%, var(--ink));
	}
	.answer.bad > :global(svg) {
		color: color-mix(in srgb, var(--color-warning) 70%, var(--ink));
	}
	.rows {
		margin-top: 0.6rem;
	}
	.ask {
		margin-bottom: 0.4rem;
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--ink);
	}
	section > :global(.nm-pill),
	.use {
		margin-top: 0.75rem;
	}
	.use {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}
</style>
