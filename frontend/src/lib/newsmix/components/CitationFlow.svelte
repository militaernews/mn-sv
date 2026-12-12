<script lang="ts">
	/** Who cites a channel and whom it cites, as two ranked bar lists. */
	import IconArrowDownLeft from '~icons/lucide/arrow-down-left';
	import IconArrowUpRight from '~icons/lucide/arrow-up-right';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { full } from '#lib/newsmix/format.js';
	import ChannelAvatar from './ChannelAvatar.svelte';

	interface Link {
		channelId: number;
		name: string;
		username: string | null;
		citations: number;
		avatar: string | null;
	}

	let { incoming, outgoing }: { incoming: Link[]; outgoing: Link[] } = $props();

	const locale = $derived(localeState.value);
	const columns = $derived([
		{
			key: 'in',
			title: m.nmCitedBy(),
			empty: m.nmCitedByEmpty(),
			links: incoming,
			icon: IconArrowDownLeft,
			tone: 'text-info',
			bar: 'bg-info/25'
		},
		{
			key: 'out',
			title: m.nmCites(),
			empty: m.nmCitesEmpty(),
			links: outgoing,
			icon: IconArrowUpRight,
			tone: 'text-warning',
			bar: 'bg-warning/25'
		}
	]);
</script>

<div class="grid gap-4 sm:grid-cols-2">
	{#each columns as column (column.key)}
		{@const Icon = column.icon}
		{@const max = Math.max(1, ...column.links.map((link) => link.citations))}
		<div>
			<h3 class="mb-2 flex items-center gap-1.5 text-sm font-semibold">
				<Icon class="size-4 {column.tone}" aria-hidden="true" />
				{column.title}
			</h3>
			{#if column.links.length}
				<ol class="space-y-1">
					{#each column.links as link (link.channelId)}
						<li>
							<a
								href="/newsmix/channel/{link.channelId}"
								class="relative flex items-center gap-2 overflow-hidden rounded-field px-2 py-1.5 text-sm transition-colors hover:bg-base-300/50"
							>
								<span
									class="absolute inset-y-0 left-0 rounded-field {column.bar}"
									style:width="{(link.citations / max) * 100}%"
									aria-hidden="true"
								></span>
								<span class="relative"
									><ChannelAvatar
										name={link.name}
										username={link.username}
										avatarUrl={link.avatar}
										size="xs"
									/></span
								>
								<span class="relative min-w-0 flex-1 truncate">{link.name}</span>
								<span class="relative font-mono text-xs tabular-nums opacity-70">
									{full(link.citations, locale)}
								</span>
							</a>
						</li>
					{/each}
				</ol>
			{:else}
				<p class="rounded-field border border-dashed border-base-300 px-3 py-4 text-sm opacity-60">
					{column.empty}
				</p>
			{/if}
		</div>
	{/each}
</div>
