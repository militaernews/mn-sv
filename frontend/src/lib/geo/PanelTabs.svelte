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

<div
	class="tabrow grid grid-cols-4"
	role="tablist"
	tabindex="-1"
	aria-label={m.geoTabs()}
	onkeydown={press}
>
	{#each TABS as { id, icon: Icon, name } (id)}
		<button
			type="button"
			role="tab"
			id="geo-tab-{id}"
			aria-selected={stage.panel && stage.tab === id}
			aria-controls="geo-panel"
			tabindex={stage.tab === id ? 0 : -1}
			class="relative grid min-h-14 content-center justify-items-center gap-[0.2rem] text-xs text-muted transition-colors duration-150 ease-[ease] after:absolute after:bottom-0 after:left-1/2 after:h-[3px] after:w-[2.2rem] after:-translate-x-1/2 after:scale-x-[0.4] after:rounded-t-[999px] after:bg-accent after:opacity-0 after:content-[''] after:transition-[opacity,scale] after:duration-[180ms] after:ease-[ease] hover:text-ink aria-selected:font-bold aria-selected:text-strong aria-selected:after:scale-x-100 aria-selected:after:opacity-100 focus-visible:rounded-[0.8rem] focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-[-4px] motion-reduce:after:transition-none"
			onclick={() => pick(id)}
		>
			<span class="relative text-[1.2rem]">
				<Icon aria-hidden="true" />
				{#if id === 'points' && maps.doc.items.length}<b
						class="absolute top-[-0.35rem] left-[0.85rem] min-w-4 rounded-full bg-accent px-1 text-center text-[0.65rem] leading-4 text-accent-ink"
						>{maps.doc.items.length}</b
					>
				{:else if busy[id]}<i
						class="absolute top-[-0.1rem] left-[0.85rem] size-2 rounded-full bg-accent text-accent-ink"
					></i><span class="sr-only">{m.geoTabActive()}</span>{/if}
			</span>
			{name()}
		</button>
	{/each}
</div>
