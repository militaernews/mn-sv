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

<section
	class="min-w-0 rounded-card border border-line bg-card px-4 py-[1.1rem] md:px-6 md:py-[1.35rem]"
	aria-labelledby="nm-events"
>
	<div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-[0.6rem]">
		<h2 id="nm-events" class="text-[1.05rem] font-extrabold text-strong">{m.nmPostHistory()}</h2>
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
	<p class="mt-[0.2rem] max-w-[65ch] text-sm text-muted">{m.nmPostHistoryText()}</p>
	<ol class="my-[0.7rem]">
		{#each shown as event (event.kind + event.messageId + event.at)}
			<li
				class="grid grid-cols-[auto_minmax(0,1fr)] gap-[0.8rem] py-[0.6rem] [&:not(:first-child)]:border-t [&:not(:first-child)]:border-line"
			>
				<span
					class={[
						'grid size-[2.1rem] place-items-center rounded-full',
						isGone(event)
							? 'bg-[color-mix(in_oklab,var(--color-error)_14%,transparent)] text-error'
							: 'bg-accent-soft text-accent'
					]}
					aria-hidden="true"
				>
					{#if isGone(event)}<IconTrash class="size-4" />{:else}<IconPencil class="size-4" />{/if}
				</span>
				<div>
					<p
						class="flex flex-wrap items-center gap-x-[0.7rem] text-[0.8rem] tabular-nums text-muted"
					>
						<b class="text-[0.9rem] text-strong"
							>{isGone(event) ? m.nmPostDeleted() : m.nmPostEdited()}</b
						>
						<span>{formatDateUtc(event.at * 1000)}, {clock(event.at)} UTC</span>
						{#if username && !isGone(event)}
							<a
								class="relative inline-flex items-center gap-1 font-bold text-accent after:absolute after:inset-x-[-0.4rem] after:inset-y-[-0.8rem] after:content-['']"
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
					{#if event.text}<p
							class={[
								'mt-[0.15rem] text-[0.9rem] leading-[1.5] [overflow-wrap:anywhere] whitespace-pre-line',
								isGone(event) &&
									'line-through [text-decoration-color:color-mix(in_oklab,var(--color-error)_60%,transparent)]'
							]}
						>
							{event.text}
						</p>{/if}
				</div>
			</li>
		{/each}
	</ol>
	{#if list.length > FIRST}
		<button
			type="button"
			class="btn h-auto min-h-11 flex-none rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent aria-pressed:border-accent aria-pressed:bg-accent-soft active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 px-3.5"
			onclick={() => (open = !open)}
		>
			{open ? m.intelShowLess() : m.intelShowAll({ count: full(list.length, locale) })}
		</button>
	{/if}
</section>
