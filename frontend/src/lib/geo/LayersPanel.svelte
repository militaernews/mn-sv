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
	<label class="layer">
		<span><strong>{label}</strong><small>{about}</small></span>
		<input type="checkbox" class="toggle" checked={on} onchange={turn} />
	</label>
{/snippet}
{#snippet broken(again: () => void)}
	<p class="broken" role="alert">
		{m.geoLayerFailed()}
		<button type="button" class="ghost" onclick={again}>{m.errorRetry()}</button>
	</p>
{/snippet}

<section>
	<h3>{m.geoBase()}</h3>
	<BasePicker />
</section>

<section>
	<h3>{m.geoLive()}</h3>
	<div class="layers">
		<div>
			{@render layer(m.geoHeat(), m.geoHeatAbout(), live.showsHeat, () => live.toggleHeat())}
			{#if live.heat === 'failed'}
				{@render broken(() => live.toggleHeat(true))}
			{:else if live.showsHeat}
				<div class="more">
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
					<p class="quiet" role="status">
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
				<div class="more day">
					<button
						type="button"
						class="ghost"
						aria-label={m.geoDayBefore()}
						onclick={() => step(-1)}
					>
						<IconBack aria-hidden="true" />
					</button>
					<input
						type="date"
						class="input input-sm"
						min="2016-01-01"
						max={latest}
						value={day}
						aria-label={m.geoDay()}
						onchange={(event) => showDay(event.currentTarget.value)}
					/>
					<button
						type="button"
						class="ghost"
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
				<p class="quiet more" role="status">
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
	<p class="quiet">{m.geoOthersAbout()}</p>
	<label class="find">
		<IconSearch aria-hidden="true" />
		<input
			class="input input-sm w-full"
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
	<ul>
		{#each shown as source (source.url)}
			<li>
				{#if source.apart}
					<a href={sourceAt(source.url, here())} target="_blank" rel="noopener noreferrer">
						<span
							>{source.name}{#if source.about}<small>{source.about}</small>{/if}</span
						>
						<IconExternal aria-hidden="true" /><span class="sr-only">{m.geoNewTab()}</span>
					</a>
				{:else}
					<button
						type="button"
						aria-pressed={isOpen(source.url)}
						onclick={() => open(source.name, source.url)}
					>
						<span
							>{source.name}{#if source.about}<small>{source.about}</small>{/if}</span
						>
						<IconBeside aria-hidden="true" />
					</button>
				{/if}
			</li>
		{:else}
			<li class="quiet">{m.geoSearchNone({ text: text.trim() })}</li>
		{/each}
		{#each links as link (link.url)}
			<li class="own">
				<button
					type="button"
					aria-pressed={isOpen(link.url)}
					onclick={() => open(link.name, link.url)}
				>
					<span>{link.name}<small>{m.geoOwnLink()}</small></span>
					<IconBeside aria-hidden="true" />
				</button>
				<button
					type="button"
					class="drop"
					aria-label={m.geoRemoveLink({ name: link.name })}
					onclick={() => drop(link)}
				>
					<IconX aria-hidden="true" />
				</button>
			</li>
		{/each}
	</ul>
	{#if adding}
		<form onsubmit={add}>
			<input
				class="input input-sm w-full"
				maxlength="80"
				bind:value={name}
				placeholder={m.geoName()}
				aria-label={m.geoName()}
			/>
			<input
				class="input input-sm w-full"
				inputmode="url"
				bind:value={address}
				placeholder="https://"
				aria-label={m.geoAddress()}
				aria-invalid={address.trim() !== '' && !url}
				aria-describedby="geo-address-hint"
			/>
			<p id="geo-address-hint" class="quiet">{m.geoAddressHint()}</p>
			<div class="more">
				<button type="submit" class="ghost main" disabled={!url}>{m.geoAdd()}</button>
				<button type="button" class="ghost" onclick={() => (adding = false)}>{m.geoCancel()}</button
				>
			</div>
		</form>
	{:else}
		<button type="button" class="ghost" onclick={() => (adding = true)}>
			<IconPlus aria-hidden="true" />{m.geoAddLink()}
		</button>
	{/if}
</section>

<section>
	<h3>{m.geoElsewhere()}</h3>
	<ElsewhereLinks view={here()} />
</section>

<style>
	.layers {
		display: grid;
		gap: 0.15rem;
	}
	.layer {
		display: flex;
		min-height: 3.1rem;
		align-items: center;
		justify-content: space-between;
		gap: 0.9rem;
		cursor: pointer;
	}
	.layer span {
		display: grid;
		line-height: 1.3;
	}
	strong {
		font-size: 0.9rem;
	}
	small {
		color: var(--muted);
		font-size: 0.76rem;
		font-weight: 400;
	}
	.more {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.4rem 0.6rem;
		margin-bottom: 0.6rem;
	}
	.day {
		flex-wrap: nowrap;
	}
	.day input {
		flex: 1;
	}
	.day .ghost {
		width: 2.5rem;
		padding: 0;
		justify-content: center;
	}
	.broken {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.6rem;
		margin-bottom: 0.6rem;
		color: var(--ink);
		font-size: 0.82rem;
	}
	.find {
		position: relative;
		display: block;
		margin: 0.6rem 0 0.5rem;
	}
	.find :global(svg) {
		position: absolute;
		z-index: 1;
		top: 50%;
		left: 0.7rem;
		color: var(--muted);
		transform: translateY(-50%);
	}
	.find input {
		padding-left: 2.1rem;
	}
	ul {
		display: grid;
		margin-block: 0.4rem 0.6rem;
	}
	li {
		display: flex;
	}
	li > :is(a, button:not(.drop)) {
		display: flex;
		min-height: 2.6rem;
		flex: 1;
		align-items: center;
		justify-content: space-between;
		gap: 0.6rem;
		padding: 0.25rem 0.6rem;
		border-radius: 0.7rem;
		font-size: 0.86rem;
		text-align: left;
		transition: background-color 150ms;
	}
	li > :is(a, button):hover {
		background: var(--accent-soft);
	}
	li > :is(a, button):focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: -2px;
	}
	li > button[aria-pressed='true'] {
		background: var(--accent-soft);
		color: var(--strong);
		font-weight: 700;
	}
	li small {
		margin-left: 0.45rem;
	}
	li :global(svg) {
		flex: none;
		color: var(--muted);
	}
	.drop {
		display: grid;
		width: 2.6rem;
		flex: none;
		place-items: center;
		border-radius: 0.7rem;
	}
	form {
		display: grid;
		gap: 0.45rem;
		padding: 0.8rem;
		border: 1px solid var(--line);
		border-radius: 0.95rem;
	}
	form .more {
		margin: 0;
	}
	[aria-invalid='true'] {
		border-color: #d9363e;
	}
</style>
