<script lang="ts">
	/** Incoming and outgoing citation streams for one channel. Motion is opt-in. */
	interface Link {
		channelId: number;
		name: string;
		citations: number;
	}

	let {
		name,
		incoming,
		outgoing,
		cited,
		citing
	}: {
		name: string;
		incoming: Link[];
		outgoing: Link[];
		cited: number;
		citing: number;
	} = $props();

	let animated = $state(false);
	const IN = '#2ec5ff';
	const OUT = '#ffb454';
	const incomingPath = 'M 8 42 C 110 42 130 66 178 66';
	const outgoingPath = 'M 302 66 C 350 66 370 90 472 90';
	const shown = (links: Link[]) => links.slice(0, 6);
</script>

<section class="mt-8 rounded-lg border border-white/20 bg-white/5 p-5">
	<div class="flex flex-wrap items-center justify-between gap-3">
		<div>
			<h2 class="text-sm font-semibold tracking-wide text-white/60 uppercase">Citation flow</h2>
			<p class="mt-1 text-xs text-white/40">
				Who cites this channel, and who it cites — in collected posts
			</p>
		</div>
		<button
			type="button"
			class="btn rounded-full btn-ghost btn-sm"
			aria-pressed={animated}
			onclick={() => (animated = !animated)}
		>
			{animated ? 'Pause flow' : 'Animate flow'}
		</button>
	</div>

	<svg
		viewBox="0 0 480 132"
		class="mt-3 w-full"
		role="img"
		aria-label="{cited} incoming citations and {citing} outgoing citations"
	>
		<defs>
			<marker
				id="cf-in-arrow"
				markerWidth="8"
				markerHeight="8"
				refX="7"
				refY="4"
				orient="auto"
				markerUnits="strokeWidth"
			>
				<path d="M0,0 L8,4 L0,8 Z" fill={IN} />
			</marker>
			<marker
				id="cf-out-arrow"
				markerWidth="8"
				markerHeight="8"
				refX="7"
				refY="4"
				orient="auto"
				markerUnits="strokeWidth"
			>
				<path d="M0,0 L8,4 L0,8 Z" fill={OUT} />
			</marker>
		</defs>

		<path
			d={incomingPath}
			fill="none"
			stroke={IN}
			stroke-opacity=".35"
			stroke-width="2"
			marker-end="url(#cf-in-arrow)"
		/>
		<path
			d={outgoingPath}
			fill="none"
			stroke={OUT}
			stroke-opacity=".35"
			stroke-width="2"
			marker-end="url(#cf-out-arrow)"
		/>
		<path
			class="cf-pulse {animated ? 'is-animated' : ''}"
			d={incomingPath}
			fill="none"
			stroke={IN}
			stroke-width="4"
			stroke-linecap="round"
			stroke-dasharray="3 16"
			aria-hidden="true"
		/>
		<path
			class="cf-pulse {animated ? 'is-animated' : ''}"
			d={outgoingPath}
			fill="none"
			stroke={OUT}
			stroke-width="4"
			stroke-linecap="round"
			stroke-dasharray="3 16"
			aria-hidden="true"
		/>

		<circle cx="240" cy="66" r="42" fill="#0b1d33" stroke="#ffffff40" />
		<text x="240" y="55" text-anchor="middle" font-size="10" fill="#ffffff80">THIS CHANNEL</text>
		<text x="240" y="74" text-anchor="middle" font-size="14" font-weight="700" fill="#ffffff">
			{name.slice(0, 14)}
		</text>
		<text x="10" y="20" font-size="12" fill={IN}>IN · {cited.toLocaleString()}</text>
		<text x="470" y="122" text-anchor="end" font-size="12" fill={OUT}>
			OUT · {citing.toLocaleString()}
		</text>
	</svg>

	<div class="mt-2 grid gap-5 sm:grid-cols-2">
		<div>
			<h3 class="text-xs font-semibold tracking-wide uppercase" style="color:{IN}">
				Cited by · flows in
			</h3>
			<div class="mt-2 flex flex-wrap gap-2">
				{#each shown(incoming) as item (item.channelId)}
					<a
						href={`/newsmix/channel/${item.channelId}`}
						class="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/5 px-3 py-1.5 text-sm text-white transition-colors hover:border-white/40 hover:bg-white/10"
					>
						{item.name}
						<span class="badge badge-sm badge-primary">{item.citations}</span>
					</a>
				{:else}
					<p class="text-sm text-white/40">Nothing flows in yet.</p>
				{/each}
			</div>
		</div>
		<div>
			<h3 class="text-xs font-semibold tracking-wide uppercase" style="color:{OUT}">
				Cites · flows out
			</h3>
			<div class="mt-2 flex flex-wrap gap-2">
				{#each shown(outgoing) as item (item.channelId)}
					<a
						href={`/newsmix/channel/${item.channelId}`}
						class="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/5 px-3 py-1.5 text-sm text-white transition-colors hover:border-white/40 hover:bg-white/10"
					>
						{item.name}
						<span class="badge badge-sm">{item.citations}</span>
					</a>
				{:else}
					<p class="text-sm text-white/40">Nothing flows out yet.</p>
				{/each}
			</div>
		</div>
	</div>
</section>

<style>
	.cf-pulse {
		opacity: 0.6;
	}
	@media (prefers-reduced-motion: no-preference) {
		.cf-pulse.is-animated {
			animation: cf-flow 1.8s linear infinite;
			opacity: 0.95;
		}
	}
	@keyframes cf-flow {
		to {
			stroke-dashoffset: -38;
		}
	}
</style>
