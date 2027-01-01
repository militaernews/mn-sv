<script lang="ts">
	/** Channels the sources pass on most although Newsmix does not follow them: who cites each
	 *  of them, and a way to suggest it with everything known filled in. */
	import IconPlus from '~icons/lucide/plus';
	import IconSend from '~icons/lucide/send';
	import { localeState } from '#lib/locale.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import { full } from '../format.js';
	import Bars from './Bars.svelte';
	import type { Outsider } from './figures.js';
	import Panel from './Panel.svelte';

	interface Props {
		id: string;
		rows: Outsider[];
		/** May suggest a channel for the catalogue. */
		member: boolean;
	}
	let { id, rows, member }: Props = $props();

	const n = (value: number) => full(value, localeState.value);
	const byId = $derived(new Map(rows.map((row) => [row.channelId, row])));
	const suggest = (row: Outsider) =>
		`/newsmix/channel/new?${new URLSearchParams({
			channelId: String(row.channelId),
			channelName: row.title,
			...(row.username && { username: row.username })
		})}`;
</script>

<Panel {id} title={m.statsUntracked()} says={m.statsUntrackedText()}>
	<Bars
		rows={rows.map((row) => ({
			id: row.channelId,
			label: row.title,
			value: row.forwards + row.mentions,
			note: m.statsOutsideNote({
				forwards: n(row.forwards),
				mentions: n(row.mentions),
				sources: n(row.sources)
			}),
			href: `/newsmix/network?channel=${row.channelId}`,
			title: m.statsWhoCites({ name: row.title })
		}))}
	>
		{#snippet end(bar)}
			{const row = $derived(byId.get(Number(bar.id)))}
			{#if row && member}
				<a
					class="inline-flex min-h-11 min-w-11 flex-none items-center justify-center gap-[0.35rem] rounded-full px-3 text-[0.85rem] font-bold text-accent transition-[background-color] duration-150 hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent max-[30rem]:px-0"
					href={suggest(row)}
					aria-label={m.statsSuggestName({ name: row.title })}
				>
					<IconPlus class="size-4" aria-hidden="true" />
					<span class="max-[30rem]:hidden">{m.statsSuggest()}</span>
				</a>
			{:else if row?.username}
				<a
					class="inline-flex min-h-11 min-w-11 flex-none items-center justify-center gap-[0.35rem] rounded-full px-3 text-[0.85rem] font-bold text-accent transition-[background-color] duration-150 hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent max-[30rem]:px-0"
					href="https://t.me/{row.username}"
					target="_blank"
					rel="noopener noreferrer"
					aria-label={m.nmOpenTelegram()}
					title={m.nmOpenTelegram()}
				>
					<IconSend class="size-4" aria-hidden="true" />
				</a>
			{/if}
		{/snippet}
	</Bars>
</Panel>
