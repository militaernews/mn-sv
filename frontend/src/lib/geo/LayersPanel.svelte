<script lang="ts">
	/** What lies under and over the drawing: the base map, live data and maps by others. */
	import { onMount } from 'svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { toasts } from '#lib/toast.svelte.js';
	import FilterChips from '#lib/FilterChips.svelte';
	import IconBack from '~icons/lucide/chevron-left';
	import IconBeside from '~icons/lucide/panel-left-open';
	import IconExternal from '~icons/lucide/external-link';
	import IconNext from '~icons/lucide/chevron-right';
	import IconPlus from '~icons/lucide/plus';
	import IconSearch from '~icons/lucide/search';
	import IconX from '~icons/lucide/x';
	import BasePicker from './BasePicker.svelte';
	import ElsewhereLinks from './ElsewhereLinks.svelte';
	import { HEAT_DAYS, live } from './live.svelte.js';
	import {
		SOURCES,
		TOPICS,
		cleanLinks,
		oldLinks,
		readLink,
		sourceAt,
		type OwnLink,
		type Topic
	} from './sources.js';
	import { stage } from './stage.svelte.js';
	import { word } from './words.js';

	const KEY = 'mn:geo:links';
	const DAY = 86_400_000;
	const { extras } = $derived(stage);
	const ghostBase =
		'inline-flex min-h-10 cursor-pointer items-center justify-center gap-[0.45rem] rounded-[0.75rem] border text-[0.82rem] font-bold transition-[background-color,border-color,transform] duration-150 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-1 focus-within:outline-2 focus-within:outline-accent focus-within:outline-offset-1 disabled:cursor-default disabled:opacity-55 aria-disabled:cursor-default aria-disabled:opacity-55 [@media(pointer:coarse)]:min-h-11';
	const ghost = `${ghostBase} border-line bg-card px-[0.8rem] text-ink hover:border-accent hover:bg-accent-soft`;
	const ghostMain = `${ghostBase} border-transparent bg-accent px-[0.8rem] text-accent-ink`;
	const ghostSquare = `${ghostBase} w-10 border-line bg-card p-0! text-ink hover:border-accent hover:bg-accent-soft`;

	/* ---------- The satellite picture of a day ---------- */

	const iso = (time: number) => new Date(time).toISOString().slice(0, 10);
	/** The satellites pass around noon; the picture is complete some hours later. */
	const latest = iso(Date.now() - 14 * 3_600_000);
	let day = $state(latest);
	const showDay = (value: string) => {
		if (!/^\d{4}-\d\d-\d\d$/.test(value)) return;
		day = value > latest ? latest : value;
		if (stage.extras.day) stage.extras = { ...stage.extras, day };
	};
	const step = (days: number) => showDay(iso(Date.parse(day) + days * DAY));

	/* ---------- Maps by others ---------- */

	const TOPIC_NAMES: Record<Topic, () => string> = {
		front: m.geoTopicFront,
		events: m.geoTopicEvents,
		losses: m.geoTopicLosses,
		works: m.geoTopicWorks,
		tools: m.geoTopicTools,
		regions: m.geoTopicRegions
	};
	let topic = $state<Topic>('front');
	let text = $state('');
	const lang = $derived(localeState.value);
	const named = $derived(
		SOURCES.map((source) => ({ ...source, about: source.note ? word(source.note, lang) : '' }))
	);
	const shown = $derived.by(() => {
		const query = text.trim().toLowerCase();
		if (!query) return named.filter((source) => source.topic === topic);
		return named.filter(({ name, about, topic: of }) =>
			`${name} ${about} ${TOPIC_NAMES[of]()}`.toLowerCase().includes(query)
		);
	});
	const here = () => ({ ...stage.centre, zoom: stage.camera.zoom });
	const isOpen = (url: string) => stage.beside?.kind === 'site' && stage.beside.url === url;
	const open = (name: string, url: string) =>
		(stage.beside = isOpen(url) ? null : { kind: 'site', name, url });

	let links = $state.raw<OwnLink[]>([]);
	onMount(() => {
		try {
			const kept = localStorage.getItem(KEY);
			links = kept
				? cleanLinks(JSON.parse(kept))
				: oldLinks(JSON.parse(localStorage.getItem('customMapSources') ?? 'null'));
		} catch {
			// Unreadable or blocked storage: no own links.
		}
	});
	function keep(next: OwnLink[]) {
		links = next;
		try {
			localStorage.setItem(KEY, JSON.stringify(next));
		} catch {
			// Private mode: the links last until the page is closed.
		}
	}
	let adding = $state(false);
	let name = $state('');
	let address = $state('');
	const url = $derived(readLink(address));
	function add(event: SubmitEvent) {
		event.preventDefault();
		if (!url) return;
		keep(cleanLinks([...links, { name, url }]));
		open(name.trim() || new URL(url).hostname, url);
		name = address = '';
		adding = false;
	}
	function drop(link: OwnLink) {
		const before = links;
		keep(links.filter((entry) => entry !== link));
		if (isOpen(link.url)) stage.beside = null;
		toasts.show(m.geoLinkRemoved({ name: link.name }), {
			action: { label: m.toastUndo(), run: () => keep(before) }
		});
	}
	const clock = (time: number) =>
		new Date(time).toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' });
</script>

{#snippet layer(label: string, about: string, on: boolean, turn: () => void)}
	<label class="layer flex min-h-[3.1rem] cursor-pointer items-center justify-between gap-[0.9rem]">
		<span class="grid leading-[1.3]"
			><strong class="text-[0.9rem]">{label}</strong><small
				class="text-[0.76rem] font-normal text-muted">{about}</small
			></span
		>
		<input type="checkbox" class="toggle" checked={on} onchange={turn} />
	</label>
{/snippet}
{#snippet broken(again: () => void)}
	<p
		class="broken mb-[0.6rem] flex items-center justify-between gap-[0.6rem] text-[0.82rem] text-ink"
		role="alert"
	>
		{m.geoLayerFailed()}
		<button type="button" class={ghost} onclick={again}>{m.errorRetry()}</button>
	</p>
{/snippet}

<section>
	<h3>{m.geoBase()}</h3>
	<BasePicker />
</section>

<section>
	<h3>{m.geoLive()}</h3>
	<div class="layers grid gap-[0.15rem]">
		<div>
			{@render layer(m.geoHeat(), m.geoHeatAbout(), live.showsHeat, () => live.toggleHeat())}
			{#if live.heat === 'failed'}
				{@render broken(() => live.toggleHeat(true))}
			{:else if live.showsHeat}
				<div class="more mb-[0.6rem] flex flex-wrap items-center gap-x-[0.6rem] gap-y-[0.4rem]">
					<FilterChips
						small
						label={m.geoHeatSpan()}
						value={String(live.heatDays)}
						options={HEAT_DAYS.map((days) => ({
							id: String(days),
							label: m.geoDays({ count: days })
						}))}
						onpick={(id) => {
							live.heatDays = Number(id) as (typeof HEAT_DAYS)[number];
							live.loadHeat();
						}}
					/>
					<p class="text-[0.8rem] leading-[1.45] text-muted" role="status">
						{live.heat === 'loading' ? m.geoLoading() : m.geoHeatCount({ count: live.heatCount })}
					</p>
				</div>
			{/if}
		</div>
		<div>
			{@render layer(m.geoDay(), m.geoDayAbout(), !!extras.day, () => {
				stage.extras = { ...extras, day: extras.day ? null : day };
			})}
			{#if extras.day}
				<div
					class="more day mb-[0.6rem] flex flex-nowrap items-center gap-x-[0.6rem] gap-y-[0.4rem]"
				>
					<button
						type="button"
						class={ghostSquare}
						aria-label={m.geoDayBefore()}
						onclick={() => step(-1)}
					>
						<IconBack aria-hidden="true" />
					</button>
					<input
						type="date"
						class="input input-sm flex-1"
						min="2016-01-01"
						max={latest}
						value={day}
						aria-label={m.geoDay()}
						onchange={(event) => showDay(event.currentTarget.value)}
					/>
					<button
						type="button"
						class={ghostSquare}
						aria-label={m.geoDayAfter()}
						disabled={day >= latest}
						onclick={() => step(1)}
					>
						<IconNext aria-hidden="true" />
					</button>
				</div>
			{/if}
		</div>
		<div>
			{@render layer(m.geoAircraft(), m.geoAircraftAbout(), live.showsAircraft, () =>
				live.toggleAircraft()
			)}
			{#if live.aircraft === 'failed'}
				{@render broken(() => live.toggleAircraft(true))}
			{:else if live.showsAircraft}
				<p
					class="more mb-[0.6rem] flex flex-wrap items-center gap-x-[0.6rem] gap-y-[0.4rem] text-[0.8rem] leading-[1.45] text-muted"
					role="status"
				>
					{live.aircraft === 'loading'
						? m.geoLoading()
						: m.geoAircraftCount({ count: live.aircraftCount, time: clock(live.aircraftAt) })}
				</p>
			{/if}
		</div>
		<div>
			{@render layer(m.geoSea(), m.geoSeaAbout(), extras.sea, () => {
				stage.extras = { ...extras, sea: !extras.sea };
			})}
		</div>
	</div>
</section>

<section>
	<h3>{m.geoOthers()}</h3>
	<p class="text-[0.8rem] leading-[1.45] text-muted">{m.geoOthersAbout()}</p>
	<label class="find mt-[0.6rem] mb-[0.5rem] block relative">
		<IconSearch
			class="absolute z-[1] top-1/2 left-[0.7rem] -translate-y-1/2 text-muted"
			aria-hidden="true"
		/>
		<input
			class="input input-sm w-full pl-[2.1rem]"
			type="search"
			bind:value={text}
			placeholder={m.geoOthersSearch()}
			aria-label={m.geoOthersSearch()}
		/>
	</label>
	{#if !text.trim()}
		<FilterChips
			small
			label={m.geoTopics()}
			bind:value={topic}
			options={TOPICS.map((id) => ({ id, label: TOPIC_NAMES[id]() }))}
		/>
	{/if}
	<ul class="mt-[0.4rem] mb-[0.6rem] grid">
		{#each shown as source (source.url)}
			<li class="flex">
				{#if source.apart}
					<a
						class="flex min-h-[2.6rem] flex-1 items-center justify-between gap-[0.6rem] rounded-[0.7rem] px-[0.6rem] py-[0.25rem] text-left text-[0.86rem] transition-colors duration-150 hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-[-2px]"
						href={sourceAt(source.url, here())}
						target="_blank"
						rel="noopener noreferrer"
					>
						<span
							>{source.name}{#if source.about}<small
									class="ml-[0.45rem] text-[0.76rem] font-normal text-muted">{source.about}</small
								>{/if}</span
						>
						<IconExternal class="flex-none text-muted" aria-hidden="true" /><span class="sr-only"
							>{m.geoNewTab()}</span
						>
					</a>
				{:else}
					<button
						type="button"
						class={[
							'flex min-h-[2.6rem] flex-1 items-center justify-between gap-[0.6rem] rounded-[0.7rem] px-[0.6rem] py-[0.25rem] text-left text-[0.86rem] transition-colors duration-150 hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-[-2px]',
							isOpen(source.url) && 'bg-accent-soft font-bold text-strong'
						]}
						aria-pressed={isOpen(source.url)}
						onclick={() => open(source.name, source.url)}
					>
						<span
							>{source.name}{#if source.about}<small
									class="ml-[0.45rem] text-[0.76rem] font-normal text-muted">{source.about}</small
								>{/if}</span
						>
						<IconBeside class="flex-none text-muted" aria-hidden="true" />
					</button>
				{/if}
			</li>
		{:else}
			<li class="flex text-[0.8rem] leading-[1.45] text-muted">
				{m.geoSearchNone({ text: text.trim() })}
			</li>
		{/each}
		{#each links as link (link.url)}
			<li class="own flex">
				<button
					type="button"
					class={[
						'flex min-h-[2.6rem] flex-1 items-center justify-between gap-[0.6rem] rounded-[0.7rem] px-[0.6rem] py-[0.25rem] text-left text-[0.86rem] transition-colors duration-150 hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-[-2px]',
						isOpen(link.url) && 'bg-accent-soft font-bold text-strong'
					]}
					aria-pressed={isOpen(link.url)}
					onclick={() => open(link.name, link.url)}
				>
					<span
						>{link.name}<small class="ml-[0.45rem] text-[0.76rem] font-normal text-muted"
							>{m.geoOwnLink()}</small
						></span
					>
					<IconBeside class="flex-none text-muted" aria-hidden="true" />
				</button>
				<button
					type="button"
					class="drop grid w-[2.6rem] flex-none place-items-center rounded-[0.7rem] hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-[-2px]"
					aria-label={m.geoRemoveLink({ name: link.name })}
					onclick={() => drop(link)}
				>
					<IconX class="flex-none text-muted" aria-hidden="true" />
				</button>
			</li>
		{/each}
	</ul>
	{#if adding}
		<form class="grid gap-[0.45rem] rounded-[0.95rem] border border-line p-[0.8rem]" onsubmit={add}>
			<input
				class="input input-sm w-full"
				maxlength="80"
				bind:value={name}
				placeholder={m.geoName()}
				aria-label={m.geoName()}
			/>
			<input
				class="input input-sm w-full aria-[invalid=true]:border-[#d9363e]"
				inputmode="url"
				bind:value={address}
				placeholder="https://"
				aria-label={m.geoAddress()}
				aria-invalid={address.trim() !== '' && !url}
				aria-describedby="geo-address-hint"
			/>
			<p id="geo-address-hint" class="text-[0.8rem] leading-[1.45] text-muted">
				{m.geoAddressHint()}
			</p>
			<div class="more m-0 flex flex-wrap items-center gap-x-[0.6rem] gap-y-[0.4rem]">
				<button type="submit" class={ghostMain} disabled={!url}>{m.geoAdd()}</button>
				<button type="button" class={ghost} onclick={() => (adding = false)}>{m.geoCancel()}</button
				>
			</div>
		</form>
	{:else}
		<button type="button" class={ghost} onclick={() => (adding = true)}>
			<IconPlus aria-hidden="true" />{m.geoAddLink()}
		</button>
	{/if}
</section>

<section>
	<h3>{m.geoElsewhere()}</h3>
	<ElsewhereLinks view={here()} />
</section>
