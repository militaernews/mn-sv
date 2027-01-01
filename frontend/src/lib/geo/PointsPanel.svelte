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
	class="name mb-[0.35rem] min-h-11 w-full rounded-[0.6rem] bg-transparent px-[0.35rem] text-[1.15rem] font-bold text-ellipsis [font-family:var(--font-display)] transition-[background-color] duration-150 ease-[ease] placeholder:text-muted hover:bg-[color-mix(in_srgb,var(--accent-soft)_60%,transparent)] focus:bg-accent-soft focus:outline-2 focus:outline-accent focus:outline-offset-0"
	maxlength="120"
	value={doc.title}
	placeholder={m.geoUntitled()}
	aria-label={m.geoTitle()}
	oninput={(event) => maps.change({ title: event.currentTarget.value }, 'title')}
/>
<div class="head mb-[0.7rem] flex flex-wrap gap-[0.4rem]">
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
	<ul class="items mt-[0.4rem] grid gap-[0.3rem]" bind:this={list}>
		{#each shown as item (item.id)}
			{const own = $derived(stage.selected === item.id)}
			<li
				class={[
					'rounded-[0.95rem] border transition-[background-color,border-color] duration-150 ease-[ease] hover:bg-[color-mix(in_srgb,var(--accent-soft)_60%,transparent)]',
					own
						? 'own border-[color-mix(in_srgb,var(--accent)_55%,var(--line))] bg-card'
						: 'border-transparent',
					item.done && 'done',
					item.hidden && 'away'
				]}
				data-item={item.id}
			>
				<div class="line flex items-center">
					<button
						type="button"
						class="pick flex min-h-[3.25rem] min-w-0 flex-1 items-center gap-[0.65rem] rounded-[0.95rem] px-2 py-[0.35rem] text-left focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-[-2px]"
						aria-expanded={own}
						onclick={() => {
							const opens = !own;
							stage.selected = opens ? item.id : '';
							if (opens && !item.hidden) stage.bring(item);
						}}
					>
						<svg
							class={['flex-none rounded-[0.6rem] bg-[#1b2f4d]', item.hidden && 'opacity-40']}
							width="32"
							height="32"
							aria-hidden="true"
						>
							<MarkShapes marks={legendSample(item, [16, 16], 1.4, ICONS, localeState.value)} />
						</svg>
						<span class="grid min-w-0 leading-[1.3]">
							<strong
								class={[
									'overflow-hidden text-ellipsis whitespace-nowrap text-[0.9rem]',
									item.done && 'text-muted line-through'
								]}>{item.name || KINDS[item.kind]()}</strong
							>
							<small class="text-[0.74rem] text-muted tabular-nums">{about(item)}</small>
						</span>
						{#if item.hidden}<IconEyeOff
								class={['ml-auto text-muted', item.hidden && 'opacity-40']}
								aria-hidden="true"
							/>{/if}
					</button>
					<button
						type="button"
						class="tick group grid size-11 flex-none place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-[-2px]"
						role="checkbox"
						aria-checked={item.done}
						aria-label={m.geoTick({ name: item.name || KINDS[item.kind]() })}
						title={m.geoTickHint()}
						onclick={() => stage.edit(item.id, { done: !item.done })}
					>
						<i
							class={[
								'grid size-[1.4rem] place-items-center rounded-full border-2 text-[0.85rem] transition-[background-color,border-color,scale] duration-150 ease-[ease]',
								item.done
									? 'scale-[1.06] border-[#1f9d55] bg-[#1f9d55] text-white'
									: 'border-line text-transparent group-hover:border-[#1f9d55]'
							]}><IconCheck aria-hidden="true" /></i
						>
					</button>
				</div>
				{#if own}<ItemEditor {item} />{/if}
			</li>
		{/each}
	</ul>
{:else}
	<div class="empty grid gap-2 rounded-2xl border border-dashed border-line px-4 py-[1.1rem]">
		<strong>{m.geoEmpty()}</strong>
		<p class="text-[0.84rem] text-muted">{m.geoEmptyText()}</p>
		<div class="examples flex flex-wrap gap-[0.4rem]">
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

<div class="foot mt-[0.8rem] flex flex-wrap gap-[0.4rem]">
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
	<div class="paste mt-[0.6rem] grid gap-2">
		<textarea
			class="textarea w-full tabular-nums"
			rows="4"
			bind:value={pasted}
			aria-label={m.geoAddMany()}
			placeholder={'Bakhmut; 48.59, 38.00\nChasiv Yar 48.5870, 37.8340\n37U DQ 27 82'}></textarea>
		<p class="text-[0.84rem] text-muted">{m.geoAddHint()}</p>
		<div class="flex flex-wrap gap-[0.4rem]">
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
