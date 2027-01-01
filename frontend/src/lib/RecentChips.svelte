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
</script>

{#if tools.length || searches.length}
	<div class={['recent-chips', extra]}>
		{#if tools.length}
			<div class="recent" role="group" aria-label={toolsLabel ?? toolsTitle}>
				{#if toolsTitle}<span class="recent-title">{toolsTitle}</span>{/if}
				{#each tools as tool (tool.id)}
					<a href={tool.href} class="chip-in recent-chip">{tool.label}</a>
				{/each}
				{#if oncleartools}
					<button
						type="button"
						class="recent-clear"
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
			<div class="recent" role="group" aria-label={searchLabel ?? searchTitle}>
				{#if searchTitle}<span class="recent-title">{searchTitle}</span>{/if}
				{#each searches as term (term)}
					<button type="button" class="chip-in recent-chip" onclick={() => onsearch(term)}>
						<IconSearch class="size-3" aria-hidden="true" />
						{term}
					</button>
				{/each}
				{#if onclearsearches}
					<button
						type="button"
						class="recent-clear"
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

<style>
	.recent-chips {
		display: grid;
		gap: 0.75rem;
		min-width: 0;
	}
	.recent {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		overflow-x: auto;
		scrollbar-width: none;
		margin-inline: calc(-1 * var(--page-gutter));
		padding-inline: var(--page-gutter);
	}
	@media (width >= 40rem) {
		.recent {
			margin-inline: 0;
			padding-inline: 0;
		}
	}
	.recent-title {
		flex: none;
		font-size: 0.78rem;
		font-weight: 600;
		color: var(--muted);
	}
	.recent-chip {
		position: relative;
		display: inline-flex;
		min-height: 2rem;
		flex: none;
		align-items: center;
		gap: 0.3rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--card);
		padding-inline: 0.75rem;
		font-size: 0.8rem;
		font-weight: 600;
		color: var(--ink);
		transition:
			border-color 150ms ease,
			color 150ms ease;
	}
	.recent-chip:hover {
		border-color: var(--accent);
		color: var(--accent);
	}
	/* The pills are small; what a finger hits is not. */
	.recent-chip::after {
		content: '';
		position: absolute;
		inset: -0.4rem 0;
	}
	.recent-clear {
		position: relative;
		display: grid;
		flex: none;
		place-items: center;
		width: 2rem;
		height: 2rem;
		border-radius: 999px;
		color: var(--muted);
	}
	.recent-clear::after {
		content: '';
		position: absolute;
		inset: -0.4rem -0.375rem;
	}
	.recent-clear:hover {
		background: var(--bg-2);
		color: var(--strong);
	}
	@media (prefers-reduced-motion: reduce) {
		.recent-chip {
			transition: none;
		}
	}
</style>
