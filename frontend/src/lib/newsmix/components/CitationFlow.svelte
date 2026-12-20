<script lang="ts">
	/** Who cites a channel and whom it cites: compact ranked lists, and a
	 *  fullscreen hub-and-spoke map with edges measured from the real layout. */
	import IconArrowDownLeft from '~icons/lucide/arrow-down-left';
	import IconArrowUpRight from '~icons/lucide/arrow-up-right';
	import IconMaximize from '~icons/lucide/maximize-2';
	import IconX from '~icons/lucide/x';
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

	interface Props {
		incoming: Link[];
		outgoing: Link[];
		/** Every edge's sum and the number of channels per direction. */
		totals?: { incoming: number; outgoing: number; citingChannels: number; citedChannels: number };
		/** The channel in the middle of the map. */
		channel?: {
			channelId: number;
			name: string;
			username: string | null;
			avatar: string | null;
		} | null;
	}

	let { incoming, outgoing, totals, channel = null }: Props = $props();

	const locale = $derived(localeState.value);
	// One scale for both sides, so a bar's length means the same everywhere.
	const max = $derived(
		Math.max(1, ...incoming.map((l) => l.citations), ...outgoing.map((l) => l.citations))
	);
	const sums = $derived({
		incoming: totals?.incoming ?? incoming.reduce((n, l) => n + l.citations, 0),
		outgoing: totals?.outgoing ?? outgoing.reduce((n, l) => n + l.citations, 0)
	});
	const columns = $derived([
		{
			key: 'in' as const,
			title: m.nmCitedBy(),
			empty: m.nmCitedByEmpty(),
			links: incoming,
			icon: IconArrowDownLeft,
			tone: 'text-info',
			bar: 'bg-info/25',
			edge: 'var(--color-info)'
		},
		{
			key: 'out' as const,
			title: m.nmCites(),
			empty: m.nmCitesEmpty(),
			links: outgoing,
			icon: IconArrowUpRight,
			tone: 'text-warning',
			bar: 'bg-warning/25',
			edge: 'var(--color-warning)'
		}
	]);

	let expanded = $state(false);
	let dialog = $state<HTMLDialogElement>();
	let mapEl = $state<HTMLElement>();
	let hovered = $state<string | null>(null);

	interface Edge {
		key: string;
		side: 'in' | 'out';
		count: number;
		d: string;
	}
	let edges = $state<Edge[]>([]);

	$effect.pre(() => {
		if (!dialog) return;
		if (expanded && !dialog.open) {
			hovered = null;
			dialog.showModal();
		} else if (!expanded && dialog.open) {
			dialog.close();
		}
	});

	/** Edge paths from the rows' real positions to the hub's centre. */
	function measure() {
		const host = mapEl;
		const hub = host?.querySelector<HTMLElement>('[data-hub]');
		if (!host || !hub) return;
		const box = host.getBoundingClientRect();
		const hubBox = hub.getBoundingClientRect();
		if (box.width === 0) return;
		const hx = hubBox.left + hubBox.width / 2 - box.left;
		const hy = hubBox.top + hubBox.height / 2 - box.top;
		const next: Edge[] = [];
		for (const side of ['in', 'out'] as const) {
			host.querySelectorAll<HTMLElement>(`[data-node="${side}"]`).forEach((node, index) => {
				const b = node.getBoundingClientRect();
				const x = (side === 'in' ? b.right : b.left) - box.left;
				const y = b.top + b.height / 2 - box.top;
				const control = (x + hx) / 2;
				next.push({
					key: `${side}-${index}`,
					side,
					count: Number(node.dataset.count ?? 1),
					d: `M ${x} ${y} C ${control} ${y} ${control} ${hy} ${hx} ${hy}`
				});
			});
		}
		edges = next;
	}

	$effect(() => {
		// Re-measure when the map opens, its data changes or it is resized.
		void expanded;
		void incoming;
		void outgoing;
		if (!expanded || !mapEl) {
			edges = [];
			return;
		}
		const observer = new ResizeObserver(() => measure());
		observer.observe(mapEl);
		const frame = requestAnimationFrame(measure);
		return () => {
			observer.disconnect();
			cancelAnimationFrame(frame);
		};
	});

	const edgeWidth = (count: number) => 1.25 + 5 * Math.sqrt(count / max);
	const edgeOpacity = (key: string) => (hovered == null ? 0.55 : hovered === key ? 1 : 0.12);
	const share = (citations: number) =>
		Math.round((citations / Math.max(1, sums.incoming + sums.outgoing)) * 100);
</script>

<div class="space-y-3">
	<div class="flex flex-wrap items-center gap-2">
		<span class="badge gap-1 border-info/30 bg-info/10 badge-sm text-info">
			<IconArrowDownLeft class="size-3" aria-hidden="true" />
			{full(sums.incoming, locale)}
		</span>
		<span class="badge gap-1 border-warning/30 bg-warning/10 badge-sm text-warning">
			<IconArrowUpRight class="size-3" aria-hidden="true" />
			{full(sums.outgoing, locale)}
		</span>
		<button
			type="button"
			class="btn ml-auto gap-1.5 btn-ghost btn-sm"
			onclick={() => (expanded = true)}
		>
			<IconMaximize class="size-3.5" aria-hidden="true" />
			{m.nmCitationFullscreen()}
		</button>
	</div>

	<div class="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">
		{#each columns as column (column.key)}
			{const Icon = $derived(column.icon)}
			<div class="min-w-0">
				<h3 class="mb-2 flex items-center gap-1.5 text-sm font-semibold">
					<Icon class="size-4 {column.tone}" aria-hidden="true" />
					{column.title}
				</h3>
				{#if column.links.length}
					<ol class="space-y-1">
						{#each column.links as entry (entry.channelId)}
							<li>
								<a
									href="/newsmix/channel/{entry.channelId}"
									class="relative flex items-center gap-2 overflow-hidden rounded-field px-2 py-1.5 text-sm transition-colors hover:bg-base-300/50"
								>
									<span
										class="absolute inset-y-0 left-0 rounded-field {column.bar}"
										style:width="{(entry.citations / max) * 100}%"
										aria-hidden="true"
									></span>
									<span class="relative"
										><ChannelAvatar
											name={entry.name}
											username={entry.username}
											avatarUrl={entry.avatar}
											size="xs"
										/></span
									>
									<span class="relative min-w-0 flex-1 truncate">{entry.name}</span>
									<span class="relative shrink-0 font-mono text-xs tabular-nums opacity-70">
										{full(entry.citations, locale)}
									</span>
								</a>
							</li>
						{/each}
					</ol>
				{:else}
					<p
						class="rounded-field border border-dashed border-base-300 px-3 py-4 text-sm opacity-60"
					>
						{column.empty}
					</p>
				{/if}
			</div>
		{/each}
	</div>
</div>

<dialog
	bind:this={dialog}
	class="citation-dialog"
	aria-labelledby="citation-map-title"
	oncancel={(event) => {
		event.preventDefault();
		expanded = false;
	}}
	onclick={(event) => {
		if (event.target === dialog) expanded = false;
	}}
>
	<div class="flex h-dvh w-full flex-col bg-base-100 text-base-content">
		<header
			class="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-base-300 px-4 py-3 sm:px-6"
		>
			<h2 id="citation-map-title" class="text-lg font-extrabold sm:text-xl">
				{m.nmCitationMap()}
			</h2>
			<span class="badge gap-1 border-info/30 bg-info/10 badge-sm text-info">
				<IconArrowDownLeft class="size-3" aria-hidden="true" />
				{full(sums.incoming, locale)}
			</span>
			<span class="badge gap-1 border-warning/30 bg-warning/10 badge-sm text-warning">
				<IconArrowUpRight class="size-3" aria-hidden="true" />
				{full(sums.outgoing, locale)}
			</span>
			<button
				type="button"
				class="btn ml-auto btn-circle btn-ghost btn-sm"
				aria-label={m.nmCitationClose()}
				onclick={() => (expanded = false)}
			>
				<IconX class="size-4" aria-hidden="true" />
			</button>
		</header>

		<div class="min-h-0 flex-1 overflow-y-auto p-4 sm:p-8">
			<div
				bind:this={mapEl}
				class="citation-stage relative mx-auto grid min-h-full max-w-6xl grid-cols-[minmax(0,1fr)] content-center items-center gap-6 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]"
			>
				<svg
					class="pointer-events-none absolute inset-0 hidden h-full w-full md:block"
					aria-hidden="true"
				>
					{#each edges as edge (edge.key)}
						<path
							d={edge.d}
							fill="none"
							stroke={edge.side === 'in' ? 'var(--color-info)' : 'var(--color-warning)'}
							stroke-width={edgeWidth(edge.count)}
							stroke-opacity={edgeOpacity(edge.key)}
							stroke-linecap="round"
							class="transition-[stroke-opacity] duration-150"
						/>
					{/each}
				</svg>

				{#each columns as column (column.key)}
					{const Icon = $derived(column.icon)}
					<ol
						class="relative z-10 flex min-w-0 flex-col gap-1.5 {column.key === 'in'
							? 'md:order-1'
							: 'md:order-3'}"
						aria-label={column.title}
					>
						<li
							class="mb-1 flex items-center gap-1.5 text-xs font-bold tracking-wide uppercase opacity-60"
						>
							<Icon class="size-3.5 {column.tone}" aria-hidden="true" />
							{column.title}
						</li>
						{#each column.links as entry, index (entry.channelId)}
							<li
								data-node={column.key}
								data-count={entry.citations}
								class="rounded-field transition-opacity duration-150"
								class:opacity-40={hovered != null && hovered !== `${column.key}-${index}`}
								onpointerenter={() => (hovered = `${column.key}-${index}`)}
								onpointerleave={() => (hovered = null)}
							>
								<a
									href="/newsmix/channel/{entry.channelId}"
									class="flex min-w-0 items-center gap-2.5 rounded-field border border-base-300 bg-base-100 px-2.5 py-2 transition-colors hover:border-primary/50 hover:bg-base-200"
								>
									<ChannelAvatar
										name={entry.name}
										username={entry.username}
										avatarUrl={entry.avatar}
										size="sm"
									/>
									<span class="min-w-0 flex-1">
										<span class="block truncate text-sm font-semibold">{entry.name}</span>
										<span class="block text-[0.7rem] opacity-60">
											{share(entry.citations)}% · {full(entry.citations, locale)}
										</span>
									</span>
								</a>
							</li>
						{:else}
							<li
								class="rounded-field border border-dashed border-base-300 px-3 py-4 text-sm opacity-60"
							>
								{column.empty}
							</li>
						{/each}
					</ol>

					{#if column.key === 'in'}
						<div
							data-hub
							class="relative z-10 flex flex-col items-center justify-center gap-2 py-4 md:order-2"
						>
							<div class="relative">
								<span
									class="absolute inset-0 -z-10 animate-ping rounded-full bg-primary/20 motion-reduce:animate-none"
								></span>
								<ChannelAvatar
									name={channel?.name ?? '?'}
									username={channel?.username ?? null}
									avatarUrl={channel?.avatar ?? null}
									size="xl"
								/>
							</div>
							<div class="max-w-40 text-center">
								<p class="truncate text-sm font-extrabold">{channel?.name ?? ''}</p>
								{#if channel?.username}
									<p class="truncate text-xs opacity-60">@{channel.username}</p>
								{/if}
							</div>
						</div>
					{/if}
				{/each}
			</div>
		</div>
	</div>
</dialog>

<style>
	.citation-dialog {
		position: fixed;
		inset: 0;
		width: 100%;
		height: 100%;
		max-width: 100%;
		max-height: 100%;
		margin: 0;
		padding: 0;
		border: 0;
		background: transparent;
		color: inherit;
	}
	.citation-dialog::backdrop {
		background: rgb(0 0 0 / 0.7);
	}
</style>
