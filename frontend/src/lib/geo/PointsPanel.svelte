<script lang="ts">
	/** The drawing as a list: everything on the map, the selected item opened for editing. */
	import { tick } from 'svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { copyText, toasts } from '#lib/toast.svelte.js';
	import { fileName, saveFile } from '#lib/saveFile.js';
	import FilterChips from '#lib/FilterChips.svelte';
	import IconCheck from '~icons/lucide/check';
	import IconDownload from '~icons/lucide/download';
	import IconEyeOff from '~icons/lucide/eye-off';
	import IconFolder from '~icons/lucide/folder-open';
	import IconLink from '~icons/lucide/link';
	import IconPaste from '~icons/lucide/clipboard-paste';
	import IconPlus from '~icons/lucide/plus';
	import { newBoard, toGeoJson, type Item, type ItemKind } from './board.js';
	import { takePlaces } from './actions.js';
	import { EXAMPLES } from './examples.js';
	import { formatPoint } from './coords.js';
	import ItemEditor from './ItemEditor.svelte';
	import MarkShapes from './MarkShapes.svelte';
	import { maps } from './maps.svelte.js';
	import MapsDialog from './MapsDialog.svelte';
	import { legendSample } from './picture.js';
	import { sizeText } from './scene.js';
	import { encodeMap } from './share.js';
	import { stage } from './stage.svelte.js';
	import { ICONS } from './symbols.js';
	import { word } from './words.js';

	const KINDS: Record<ItemKind, () => string> = {
		point: m.geoToolPoint,
		line: m.geoToolLine,
		arrow: m.geoToolArrow,
		area: m.geoToolArea,
		circle: m.geoToolCircle
	};
	const { doc } = $derived(maps);
	const done = $derived(doc.items.filter((item) => item.done).length);
	let filter = $state<'all' | 'open' | 'done'>('all');
	const shown = $derived(
		filter === 'all' || !done
			? doc.items
			: doc.items.filter((item) => item.done === (filter === 'done'))
	);

	let list = $state<HTMLUListElement>();
	let shelf = $state(false);
	let pasting = $state(false);
	let pasted = $state('');

	/** The item chosen on the map is brought into view in the list. */
	$effect(() => {
		const { selected, panel } = stage;
		if (!selected || !panel || !list) return;
		tick().then(() =>
			list?.querySelector(`[data-item="${selected}"]`)?.scrollIntoView({ block: 'nearest' })
		);
	});

	function about(item: Item) {
		if (item.kind === 'point')
			return formatPoint(item.points[0][1], item.points[0][0], stage.format, 4);
		const size = sizeText(item, localeState.value);
		return item.name ? `${KINDS[item.kind]()} · ${size}` : size;
	}

	function addPasted() {
		if (takePlaces(pasted)) {
			pasted = '';
			pasting = false;
		} else toasts.show(m.geoNoPlaces(), { tone: 'error' });
	}

	async function openFile(input: HTMLInputElement) {
		const file = input.files?.[0];
		input.value = '';
		if (file && !takePlaces(await file.text())) toasts.show(m.geoNoPlaces(), { tone: 'error' });
	}

	const download = () =>
		saveFile(
			new Blob([JSON.stringify(toGeoJson(doc), null, '\t')], { type: 'application/geo+json' }),
			fileName(doc.title, 'geojson', 'map')
		);

	async function link() {
		const code = await encodeMap({ board: doc, view: stage.seen() });
		const url = `${location.origin}/geo#m=${code}`;
		await copyText(url, m.geoLinkCopied(), m.toastCopyFailed());
	}
</script>

<input
	class="name"
	maxlength="120"
	value={doc.title}
	placeholder={m.geoUntitled()}
	aria-label={m.geoTitle()}
	oninput={(event) => maps.change({ title: event.currentTarget.value }, 'title')}
/>
<div class="head">
	<button type="button" class="ghost" onclick={() => (shelf = true)}>
		<IconFolder aria-hidden="true" />{m.geoMine()}
		{#if maps.list.length}<b>{maps.list.length}</b>{/if}
	</button>
	<button
		type="button"
		class="ghost"
		onclick={() => {
			maps.start(newBoard());
			stage.selected = '';
		}}
	>
		<IconPlus aria-hidden="true" />{m.geoNew()}
	</button>
</div>

{#if doc.items.length}
	{#if done}
		<FilterChips
			small
			label={m.geoFilter()}
			bind:value={filter}
			options={[
				{ id: 'all', label: m.geoFilterAll(), count: doc.items.length },
				{ id: 'open', label: m.geoFilterOpen(), count: doc.items.length - done },
				{ id: 'done', label: m.geoFilterDone(), count: done }
			]}
		/>
	{/if}
	<ul class="items" bind:this={list}>
		{#each shown as item (item.id)}
			{const own = $derived(stage.selected === item.id)}
			<li class={[own && 'own', item.done && 'done', item.hidden && 'away']} data-item={item.id}>
				<div class="line">
					<button
						type="button"
						class="pick"
						aria-expanded={own}
						onclick={() => {
							const opens = !own;
							stage.selected = opens ? item.id : '';
							if (opens && !item.hidden) stage.bring(item);
						}}
					>
						<svg width="32" height="32" aria-hidden="true">
							<MarkShapes marks={legendSample(item, [16, 16], 1.4, ICONS, localeState.value)} />
						</svg>
						<span>
							<strong>{item.name || KINDS[item.kind]()}</strong>
							<small>{about(item)}</small>
						</span>
						{#if item.hidden}<IconEyeOff aria-hidden="true" />{/if}
					</button>
					<button
						type="button"
						class="tick"
						role="checkbox"
						aria-checked={item.done}
						aria-label={m.geoTick({ name: item.name || KINDS[item.kind]() })}
						title={m.geoTickHint()}
						onclick={() => stage.edit(item.id, { done: !item.done })}
					>
						<i><IconCheck aria-hidden="true" /></i>
					</button>
				</div>
				{#if own}<ItemEditor {item} />{/if}
			</li>
		{/each}
	</ul>
{:else}
	<div class="empty">
		<strong>{m.geoEmpty()}</strong>
		<p>{m.geoEmptyText()}</p>
		<div class="examples">
			{#each EXAMPLES as example (example.id)}
				<button
					type="button"
					class="ghost"
					onclick={() => {
						maps.start(example.board(localeState.value), true);
						stage.show();
					}}
				>
					{word(example.name, localeState.value)}
				</button>
			{/each}
		</div>
	</div>
{/if}

<div class="foot">
	<button type="button" class="ghost" aria-expanded={pasting} onclick={() => (pasting = !pasting)}>
		<IconPaste aria-hidden="true" />{m.geoAddMany()}
	</button>
	{#if doc.items.length}
		<button type="button" class="ghost" onclick={link}
			><IconLink aria-hidden="true" />{m.geoCopyLink()}</button
		>
		<button type="button" class="ghost" onclick={download}>
			<IconDownload aria-hidden="true" />GeoJSON
		</button>
	{/if}
</div>
{#if pasting}
	<div class="paste">
		<textarea
			class="textarea w-full"
			rows="4"
			bind:value={pasted}
			aria-label={m.geoAddMany()}
			placeholder={'Bakhmut; 48.59, 38.00\nChasiv Yar 48.5870, 37.8340\n37U DQ 27 82'}></textarea>
		<p>{m.geoAddHint()}</p>
		<div>
			<label class="ghost">
				{m.chOpenFile()}
				<input
					type="file"
					class="sr-only"
					accept=".geojson,.json,.kml,.txt,.csv,application/json,text/*"
					onchange={(event) => openFile(event.currentTarget)}
				/>
			</label>
			<button type="button" class="ghost main" disabled={!pasted.trim()} onclick={addPasted}>
				{m.geoAdd()}
			</button>
		</div>
	</div>
{/if}

<MapsDialog bind:open={shelf} />

<style>
	.name {
		width: 100%;
		min-height: 2.75rem;
		margin-bottom: 0.35rem;
		padding-inline: 0.35rem;
		border-radius: 0.6rem;
		background: none;
		font-family: var(--font-display);
		font-size: 1.15rem;
		font-weight: 700;
		text-overflow: ellipsis;
		transition: background-color 150ms;
	}
	.name::placeholder {
		color: var(--muted);
	}
	.name:hover {
		background: color-mix(in srgb, var(--accent-soft) 60%, transparent);
	}
	.name:focus {
		background: var(--accent-soft);
		outline: 2px solid var(--accent);
	}
	.head,
	.foot,
	.paste > div,
	.examples {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
	}
	.head {
		margin-bottom: 0.7rem;
	}
	.foot {
		margin-top: 0.8rem;
	}
	.items {
		display: grid;
		gap: 0.3rem;
		margin-top: 0.4rem;
	}
	li {
		border: 1px solid transparent;
		border-radius: 0.95rem;
		transition:
			background-color 150ms,
			border-color 150ms;
	}
	li:hover {
		background: color-mix(in srgb, var(--accent-soft) 60%, transparent);
	}
	li.own {
		border-color: color-mix(in srgb, var(--accent) 55%, var(--line));
		background: var(--card);
	}
	.line {
		display: flex;
		align-items: center;
	}
	.pick {
		display: flex;
		min-width: 0;
		min-height: 3.25rem;
		flex: 1;
		align-items: center;
		gap: 0.65rem;
		padding: 0.35rem 0.5rem;
		border-radius: 0.95rem;
		text-align: left;
	}
	.pick:focus-visible,
	.tick:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: -2px;
	}
	.pick svg {
		flex: none;
		border-radius: 0.6rem;
		background: #1b2f4d;
	}
	.pick > :global(svg:last-child) {
		margin-left: auto;
		color: var(--muted);
	}
	.pick span {
		display: grid;
		min-width: 0;
		line-height: 1.3;
	}
	strong {
		overflow: hidden;
		font-size: 0.9rem;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	small {
		color: var(--muted);
		font-size: 0.74rem;
		font-variant-numeric: tabular-nums;
	}
	.done strong {
		color: var(--muted);
		text-decoration: line-through;
	}
	.away .pick svg {
		opacity: 0.4;
	}
	.tick {
		display: grid;
		width: 2.75rem;
		height: 2.75rem;
		flex: none;
		place-items: center;
		border-radius: 999px;
	}
	.tick i {
		display: grid;
		width: 1.4rem;
		height: 1.4rem;
		place-items: center;
		border: 2px solid var(--line);
		border-radius: 999px;
		color: transparent;
		font-size: 0.85rem;
		transition:
			background-color 150ms,
			border-color 150ms,
			transform 150ms;
	}
	.tick:hover i {
		border-color: #1f9d55;
	}
	.tick[aria-checked='true'] i {
		border-color: #1f9d55;
		background: #1f9d55;
		color: #ffffff;
		transform: scale(1.06);
	}
	.empty {
		display: grid;
		gap: 0.5rem;
		padding: 1.1rem 1rem;
		border: 1px dashed var(--line);
		border-radius: 1rem;
	}
	.empty p,
	.paste p {
		color: var(--muted);
		font-size: 0.84rem;
	}
	.paste {
		display: grid;
		gap: 0.5rem;
		margin-top: 0.6rem;
	}
	.paste textarea {
		font-variant-numeric: tabular-nums;
	}
</style>
