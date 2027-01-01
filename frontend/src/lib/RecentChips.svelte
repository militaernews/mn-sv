<script lang="ts">
	/** Recently opened tools and past searches as chips under a search field. */
	import IconSearch from '~icons/lucide/search';
	import IconX from '~icons/lucide/x';

	interface RecentTool {
		id: string;
		label: string;
		href: string;
	}

	let {
		tools = [],
		searches = [],
		toolsTitle,
		searchTitle,
		toolsLabel,
		toolsClearLabel,
		searchLabel,
		searchClearLabel,
		onsearch,
		oncleartools,
		onclearsearches,
		class: extra = ''
	}: {
		tools?: readonly RecentTool[];
		searches?: readonly string[];
		/** Visible heading of the row, where it needs one. */
		toolsTitle?: string;
		searchTitle?: string;
		/** Accessible name of the row, falling back to its heading. */
		toolsLabel?: string;
		searchLabel?: string;
		toolsClearLabel?: string;
		searchClearLabel?: string;
		onsearch: (term: string) => void;
		oncleartools?: () => void;
		onclearsearches?: () => void;
		class?: string;
	} = $props();

	const row =
		'flex items-center gap-[0.4rem] overflow-x-auto [scrollbar-width:none] mx-[calc(-1*var(--page-gutter))] px-[var(--page-gutter)] sm:mx-0 sm:px-0';
	const chip =
		"relative motion-safe:animate-[chip-in_220ms_cubic-bezier(0.2,1.4,0.3,1)_both] motion-reduce:animate-none inline-flex min-h-8 flex-none items-center gap-[0.3rem] rounded-full border border-line bg-card px-3 text-[0.8rem] font-semibold text-ink transition-[border-color,color] duration-150 after:absolute after:inset-x-0 after:top-[-0.4rem] after:bottom-[-0.4rem] after:content-[''] hover:border-accent hover:text-accent motion-reduce:transition-none";
	const clear =
		"relative grid size-8 flex-none place-items-center rounded-full text-muted after:absolute after:inset-[-0.4rem_-0.375rem] after:content-[''] hover:bg-page-2 hover:text-strong";
</script>

{#if tools.length || searches.length}
	<div class={['grid min-w-0 gap-3', extra]}>
		{#if tools.length}
			<div class={row} role="group" aria-label={toolsLabel ?? toolsTitle}>
				{#if toolsTitle}<span class="flex-none text-[0.78rem] font-semibold text-muted"
						>{toolsTitle}</span
					>{/if}
				{#each tools as tool (tool.id)}
					<a href={tool.href} class={chip}>{tool.label}</a>
				{/each}
				{#if oncleartools}
					<button
						type="button"
						class={clear}
						aria-label={toolsClearLabel}
						title={toolsClearLabel}
						onclick={oncleartools}
					>
						<IconX class="size-3.5" aria-hidden="true" />
					</button>
				{/if}
			</div>
		{/if}
		{#if searches.length}
			<div class={row} role="group" aria-label={searchLabel ?? searchTitle}>
				{#if searchTitle}<span class="flex-none text-[0.78rem] font-semibold text-muted"
						>{searchTitle}</span
					>{/if}
				{#each searches as term (term)}
					<button type="button" class={chip} onclick={() => onsearch(term)}>
						<IconSearch class="size-3" aria-hidden="true" />
						{term}
					</button>
				{/each}
				{#if onclearsearches}
					<button
						type="button"
						class={clear}
						aria-label={searchClearLabel}
						title={searchClearLabel}
						onclick={onclearsearches}
					>
						<IconX class="size-3.5" aria-hidden="true" />
					</button>
				{/if}
			</div>
		{/if}
	</div>
{/if}
