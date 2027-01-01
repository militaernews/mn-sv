<script lang="ts">
	/** Posts the channel changed or took back, with the words they had before. */
	import IconExternal from '~icons/lucide/external-link';
	import IconPencil from '~icons/lucide/pencil';
	import IconTrash from '~icons/lucide/trash-2';
	import FilterChips from '#lib/FilterChips.svelte';
	import { formatDateUtc } from '#lib/date.js';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { full } from '#lib/newsmix/format.js';

	interface Props {
		events: { messageId: number; kind: string; text: string | null; at: number }[];
		username: string | null;
	}
	let { events, username }: Props = $props();

	const FIRST = 4;
	const locale = $derived(localeState.value);
	const isGone = (event: Props['events'][number]) => event.kind === 'delete';
	const gone = $derived(events.filter(isGone).length);

	let kind = $state<'all' | 'edit' | 'delete'>('all');
	let open = $state(false);
	const list = $derived(
		kind === 'all' ? events : events.filter((event) => isGone(event) === (kind === 'delete'))
	);
	const shown = $derived(open ? list : list.slice(0, FIRST));
	const clock = $derived((at: number) =>
		new Date(at * 1000).toLocaleTimeString(locale, {
			hour: '2-digit',
			minute: '2-digit',
			timeZone: 'UTC'
		})
	);
</script>

<section class="mn-panel nm-panel" aria-labelledby="nm-events">
	<div class="nm-panel-head">
		<h2 id="nm-events">{m.nmPostHistory()}</h2>
		{#if gone && gone < events.length}
			<FilterChips
				label={m.nmPostHistory()}
				options={[
					{ id: 'all', label: m.nmEventsAll(), count: events.length },
					{ id: 'edit', label: m.nmPostEdited(), count: events.length - gone },
					{ id: 'delete', label: m.nmPostDeleted(), count: gone }
				]}
				small
				bind:value={kind}
			/>
		{/if}
	</div>
	<p class="nm-panel-note">{m.nmPostHistoryText()}</p>
	<ol>
		{#each shown as event (event.kind + event.messageId + event.at)}
			<li class={[isGone(event) && 'is-gone']}>
				<span class="sign" aria-hidden="true">
					{#if isGone(event)}<IconTrash class="size-4" />{:else}<IconPencil class="size-4" />{/if}
				</span>
				<div>
					<p class="head">
						<b>{isGone(event) ? m.nmPostDeleted() : m.nmPostEdited()}</b>
						<span>{formatDateUtc(event.at * 1000)}, {clock(event.at)} UTC</span>
						{#if username && !isGone(event)}
							<a
								href="https://t.me/{username}/{event.messageId}"
								target="_blank"
								rel="noopener noreferrer"
							>
								#{event.messageId}<IconExternal class="size-3.5" aria-hidden="true" />
							</a>
						{:else}
							<span>#{event.messageId}</span>
						{/if}
					</p>
					{#if event.text}<p class="text">{event.text}</p>{/if}
				</div>
			</li>
		{/each}
	</ol>
	{#if list.length > FIRST}
		<button type="button" class="mn-pill is-small" onclick={() => (open = !open)}>
			{open ? m.intelShowLess() : m.intelShowAll({ count: full(list.length, locale) })}
		</button>
	{/if}
</section>

<style>
	ol {
		margin-block: 0.7rem;
	}
	li {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		gap: 0.8rem;
		padding-block: 0.6rem;
	}
	li + li {
		border-top: 1px solid var(--line);
	}
	.sign {
		display: grid;
		width: 2.1rem;
		height: 2.1rem;
		place-items: center;
		border-radius: 999px;
		background: var(--accent-soft);
		color: var(--accent);
	}
	.is-gone .sign {
		background: color-mix(in oklab, var(--color-error) 14%, transparent);
		color: var(--color-error);
	}
	.head {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0 0.7rem;
		font-size: 0.8rem;
		font-variant-numeric: tabular-nums;
		color: var(--muted);
	}
	.head b {
		font-size: 0.9rem;
		color: var(--strong);
	}
	.head a {
		position: relative;
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
		font-weight: 700;
		color: var(--accent);
	}
	.head a::after {
		content: '';
		position: absolute;
		inset: -0.8rem -0.4rem;
	}
	.text {
		margin-top: 0.15rem;
		font-size: 0.9rem;
		line-height: 1.5;
		overflow-wrap: anywhere;
		white-space: pre-line;
	}
	.is-gone .text {
		text-decoration: line-through;
		text-decoration-color: color-mix(in oklab, var(--color-error) 60%, transparent);
	}
</style>
