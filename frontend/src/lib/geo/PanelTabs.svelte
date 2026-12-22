<script lang="ts">
	/** The four panels: a row above the panel, on phones a bar at the lower edge. */
	import { m } from '#lib/paraglide/messages.js';
	import IconFind from '~icons/lucide/scan-search';
	import IconLayers from '~icons/lucide/layers';
	import IconPicture from '~icons/lucide/image-down';
	import IconPoints from '~icons/lucide/map-pin';
	import { maps } from './maps.svelte.js';
	import { stage, type Tab } from './stage.svelte.js';

	/** `closes`: a second tap on the open tab closes its panel. */
	let { closes }: { closes: boolean } = $props();

	const TABS: { id: Tab; icon: typeof IconPoints; name: () => string }[] = [
		{ id: 'points', icon: IconPoints, name: m.geoTabPoints },
		{ id: 'find', icon: IconFind, name: m.geoTabFind },
		{ id: 'layers', icon: IconLayers, name: m.geoTabLayers },
		{ id: 'picture', icon: IconPicture, name: m.geoTabPicture }
	];
	/** Something is switched on in a panel that may be out of sight. */
	const busy = $derived({
		points: false,
		find: !!stage.finder,
		layers: !!(stage.extras.day || stage.extras.heat || stage.extras.aircraft || stage.extras.sea),
		picture: false
	});

	function pick(id: Tab) {
		if (closes && stage.panel && stage.tab === id) stage.panel = false;
		else {
			stage.tab = id;
			stage.panel = true;
		}
	}
	function press(event: KeyboardEvent) {
		const at = TABS.findIndex(({ id }) => id === stage.tab);
		const next = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: TABS.length - 1 }[
			event.key
		];
		if (next === undefined) return;
		event.preventDefault();
		pick(TABS[(next + TABS.length) % TABS.length].id);
		document.getElementById(`geo-tab-${stage.tab}`)?.focus();
	}
</script>

<div class="tabrow" role="tablist" tabindex="-1" aria-label={m.geoTabs()} onkeydown={press}>
	{#each TABS as { id, icon: Icon, name } (id)}
		<button
			type="button"
			role="tab"
			id="geo-tab-{id}"
			aria-selected={stage.panel && stage.tab === id}
			aria-controls="geo-panel"
			tabindex={stage.tab === id ? 0 : -1}
			onclick={() => pick(id)}
		>
			<span>
				<Icon aria-hidden="true" />
				{#if id === 'points' && maps.doc.items.length}<b>{maps.doc.items.length}</b>
				{:else if busy[id]}<i></i><span class="sr-only">{m.geoTabActive()}</span>{/if}
			</span>
			{name()}
		</button>
	{/each}
</div>

<style>
	.tabrow {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
	}
	button {
		position: relative;
		display: grid;
		min-height: 3.5rem;
		align-content: center;
		justify-items: center;
		gap: 0.2rem;
		color: var(--muted);
		font-size: 0.75rem;
		transition: color 150ms;
	}
	button > span {
		position: relative;
		font-size: 1.2rem;
	}
	button::after {
		position: absolute;
		bottom: 0;
		left: 50%;
		width: 2.2rem;
		height: 3px;
		border-radius: 999px 999px 0 0;
		background: var(--accent);
		content: '';
		opacity: 0;
		transform: translateX(-50%) scaleX(0.4);
		transition:
			opacity 180ms,
			transform 180ms;
	}
	button:hover {
		color: var(--ink);
	}
	button[aria-selected='true'] {
		color: var(--strong);
		font-weight: 700;
	}
	button[aria-selected='true']::after {
		opacity: 1;
		transform: translateX(-50%);
	}
	button:focus-visible {
		border-radius: 0.8rem;
		outline: 2px solid var(--accent);
		outline-offset: -4px;
	}
	b,
	i {
		position: absolute;
		top: -0.35rem;
		left: 0.85rem;
		border-radius: 999px;
		background: var(--accent);
		color: var(--accent-ink);
	}
	b {
		min-width: 1rem;
		padding: 0 0.25rem;
		font-size: 0.65rem;
		line-height: 1rem;
		text-align: center;
	}
	i {
		top: -0.1rem;
		width: 0.5rem;
		height: 0.5rem;
	}
	@media (prefers-reduced-motion: reduce) {
		button::after {
			transition: none;
		}
	}
</style>
