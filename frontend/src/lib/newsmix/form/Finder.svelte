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
	<h2 id="nm-find-title" class="text-[1.05rem] leading-[1.3] font-extrabold text-strong">
		<label for="nm-find">{m.nmFindTitle()}</label>
	</h2>
	<p class="mt-[0.15rem] text-sm leading-[1.45] text-muted" id="nm-find-hint">{m.nmFindHint()}</p>
	<div
		class="mt-3 flex items-center gap-[0.6rem] rounded-2xl border-[1.5px] border-line bg-card py-1 pr-[0.4rem] pl-[0.9rem] transition-[border-color,box-shadow] duration-150 focus-within:border-accent focus-within:shadow-[0_0_0_3px_var(--ring)]"
	>
		{#if lookup.phase === 'busy'}
			<IconLoader class="size-5 shrink-0 animate-spin text-muted" aria-hidden="true" />
		{:else}
			<IconLink class="size-5 shrink-0 text-muted" aria-hidden="true" />
		{/if}
		<input
			bind:this={input}
			id="nm-find"
			type="text"
			class="min-h-[2.9rem] min-w-0 flex-1 bg-transparent text-[1.05rem] text-ink outline-none placeholder:text-muted placeholder:opacity-80"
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
			<button
				type="button"
				class="grid size-11 flex-none place-items-center rounded-full text-muted hover:bg-accent-soft hover:text-ink"
				aria-label={m.uiClear()}
				onclick={() => put('')}
			>
				<IconX class="size-5" aria-hidden="true" />
			</button>
		{:else if canPaste}
			<button
				type="button"
				class="btn h-auto min-h-11 flex-none rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent aria-pressed:border-accent aria-pressed:bg-accent-soft active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 px-3.5"
				onclick={paste}
			>
				<IconClipboard class="size-4" aria-hidden="true" />{m.convPaste()}
			</button>
		{/if}
	</div>

	<div id="nm-find-answer" role="status" tabindex="-1">
		{#if answer}
			<p
				class="mt-3 flex items-center gap-[0.6rem] text-[0.9rem] leading-[1.45] font-semibold text-ink"
				transition:slide={{ duration }}
			>
				{#if answer.tone === 'bad'}
					<IconCircleAlert
						class="size-5 shrink-0 text-[color-mix(in_srgb,var(--color-warning)_70%,var(--ink))]"
						aria-hidden="true"
					/>
				{:else if answer.tone === 'good'}
					<IconCircleCheck
						class="size-5 shrink-0 text-[color-mix(in_srgb,var(--color-success)_62%,var(--ink))]"
						aria-hidden="true"
					/>
				{:else if answer.tone === 'known'}
					<IconSparkles class="size-5 shrink-0 text-accent" aria-hidden="true" />
				{/if}
				{answer.text}
			</p>
		{/if}
	</div>
	{#if rows.length && !found?.own}
		<div class="mt-[0.6rem]" transition:slide={{ duration }}>
			{#if found?.seen || (!found?.listed && !words)}<p
					class="mb-[0.4rem] text-sm font-semibold text-ink"
				>
					{m.nmFindSimilar()}
				</p>{/if}
			<ChannelRows channels={rows} />
		</div>
	{/if}
	{#if found?.listed}
		<a
			class="btn h-auto min-h-11 flex-none rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent aria-pressed:border-accent aria-pressed:bg-accent-soft active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 mt-3"
			href="/newsmix/channel/{found.listed.channelId}/edit"
		>
			{canModerate ? m.nmEdit() : m.nmSuggestEdit()}
		</a>
	{:else if words && found && !values.username && !values.channelId && (unused || handle)}
		<div class="mt-3 flex flex-wrap gap-2">
			{#if unused}
				<button
					type="button"
					class="btn h-auto min-h-11 flex-none rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent aria-pressed:border-accent aria-pressed:bg-accent-soft active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
					onclick={() => {
						onname(name);
						input?.focus();
					}}
				>
					{m.nmFindAsName()}
				</button>
			{/if}
			{#if handle}
				<button
					type="button"
					class="btn h-auto min-h-11 flex-none rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent aria-pressed:border-accent aria-pressed:bg-accent-soft active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
					onclick={() => put(handle)}
				>
					{m.nmFindAsHandle({ handle })}
				</button>
			{/if}
		</div>
	{/if}
</section>
