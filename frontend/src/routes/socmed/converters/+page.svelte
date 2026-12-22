<script lang="ts">
	/** One field for everything: it recognises what was pasted and opens the converter for it.
	 *  All of it happens in the browser, and the state sits behind the `#` of the address, the
	 *  part that is never sent to a server. */
	import IconArrowLeft from '~icons/lucide/arrow-left';
	import IconClipboard from '~icons/lucide/clipboard-paste';
	import IconClock from '~icons/lucide/clock';
	import IconEye from '~icons/lucide/eye';
	import IconLink from '~icons/lucide/link';
	import IconMapPin from '~icons/lucide/map-pin';
	import IconPost from '~icons/lucide/message-square-text';
	import IconScan from '~icons/lucide/scan-search';
	import IconShare from '~icons/lucide/share-2';
	import IconTimer from '~icons/lucide/timer';
	import IconX from '~icons/lucide/x';
	import FilterChips from '#lib/FilterChips.svelte';
	import SeoHead from '#lib/SeoHead.svelte';
	import DurationPanel from '#lib/convert/DurationPanel.svelte';
	import LinkPanel from '#lib/convert/LinkPanel.svelte';
	import NamePanel from '#lib/convert/NamePanel.svelte';
	import PlacePanel from '#lib/convert/PlacePanel.svelte';
	import PostPanel from '#lib/convert/PostPanel.svelte';
	import TimePanel from '#lib/convert/TimePanel.svelte';
	import { parseDuration, spanText } from '#lib/convert/duration.js';
	import { cleanLink } from '#lib/convert/links.js';
	import { coordsInLink } from '#lib/convert/mapLinks.js';
	import { parseMgrs } from '#lib/convert/mgrs.js';
	import { PLATFORMS, readPosts } from '#lib/convert/postId.js';
	import {
		canRead,
		fromHash,
		readPlace,
		recognise,
		toHash,
		TOOL_IDS,
		type ToolId
	} from '#lib/convert/recognise.js';
	import { readMoment, utcStamp } from '#lib/convert/time.js';
	import { formatDateUtc } from '#lib/date.js';
	import { skeleton } from '#lib/homoglyphs.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { keepInHash } from '#lib/navigate.js';
	import { m } from '#lib/paraglide/messages.js';
	import { revealing } from '#lib/reveal.js';
	import { isTyping, pageKey, shortcuts } from '#lib/shortcuts.svelte.js';
	import type { NavIcon } from '#lib/sitePages.js';
	import { copyText, toasts } from '#lib/toast.svelte.js';

	interface Tool {
		icon: NavIcon;
		/** Short, for the list of converters. */
		label: () => string;
		title: () => string;
		text: () => string;
		hint: () => string;
		example: string;
		/** The example shortened for a small button. */
		short?: string;
	}
	const TOOLS: Record<ToolId, Tool> = {
		time: {
			icon: IconClock,
			label: m.convTimeTitle,
			title: m.convTimeTitle,
			text: m.convTimeText,
			hint: m.convTimeHint,
			example: '1700000000'
		},
		post: {
			icon: IconPost,
			label: m.convPostTitle,
			title: m.convPostTitle,
			text: m.convPostText,
			hint: m.convPostHint,
			// The example of the encyclopedia article about these IDs.
			example: 'https://x.com/Wikipedia/status/1541815603606036480',
			short: 'x.com/…/1541815603606036480'
		},
		coords: {
			icon: IconMapPin,
			label: m.convCoordTitle,
			title: m.convCoordTitle,
			text: m.convCoordText,
			hint: m.convCoordHint,
			example: '33U UU 89880 19700'
		},
		duration: {
			icon: IconTimer,
			label: m.convDurationTitle,
			title: m.convDurationTitle,
			text: m.convDurationText,
			hint: m.convDurationHint,
			example: '36h 30m'
		},
		link: {
			icon: IconLink,
			label: m.convUrlTitle,
			title: m.convUrlTitle,
			text: m.convUrlText,
			hint: m.convUrlHint,
			example: 'https://example.org/article?id=7&utm_source=newsletter&fbclid=IwAR0abc',
			short: 'example.org/…&utm_source=…'
		},
		name: {
			icon: IconEye,
			label: m.convSpoofTitle,
			title: m.convSpoofTitle,
			text: m.convSpoofText,
			hint: m.convSpoofPlaceholder,
			// The first letter is a Cyrillic one.
			example: 'МilitärNews'
		}
	};

	let tool = $state<ToolId>('time');
	let text = $state('');
	/** The second value of a comparison. */
	let other = $state('');
	/** The platform of a bare ID, or the moment for the shadows at a place. */
	let at = $state('');
	/** Picked by hand: typing does not leave this converter any more. */
	let fixed = $state(false);

	let now = $state(Date.now());
	$effect(() => {
		now = Date.now();
		const timer = setInterval(() => (now = Date.now()), 1000);
		return () => clearInterval(timer);
	});

	const typed = $derived(text.trim().length > 0);
	/** Recognising depends on the day, not on the second. */
	const today = $derived(Math.floor(now / 60_000) * 60_000);
	const fitting = $derived(recognise(text, today));
	const readable = $derived(canRead(tool, text, today));
	const alternatives = $derived(fitting.filter((id) => id !== tool));

	function open(id: ToolId) {
		if (id === tool) return;
		tool = id;
		other = '';
		at = '';
	}

	/** Moves on to the converter that understands the text best. */
	function follow() {
		const [best] = recognise(text);
		if (best && (!fixed || !canRead(tool, text))) open(best);
	}

	let pause: ReturnType<typeof setTimeout> | undefined;
	/** Typing has stopped for a moment, so complaining is fair now. */
	let paused = $state(true);
	function onInput(event: Event) {
		clearTimeout(pause);
		paused = false;
		if ((event as InputEvent).inputType?.startsWith('insertFrom')) return arrive(text);
		if (!typed) {
			fixed = false;
			other = '';
			at = '';
		}
		pause = setTimeout(() => {
			if (!fixed) follow();
			pause = setTimeout(() => (paused = true), 600);
		}, 300);
	}

	function clear() {
		arrive('');
		fixed = false;
		field?.focus();
	}

	/** A whole value at once: pasted, dropped or picked from the examples. */
	function arrive(value: string) {
		clearTimeout(pause);
		text = value.replace(/\s*[\r\n]+\s*/g, ' ').trim();
		other = '';
		at = '';
		follow();
		paused = true;
	}

	function pick(id: ToolId) {
		// A text the new converter cannot read would only be in the way.
		if (typed && !canRead(id, text)) text = '';
		open(id);
		fixed = true;
	}

	let field = $state<HTMLInputElement>();
	async function paste() {
		try {
			arrive(await navigator.clipboard.readText());
		} catch {
			toasts.show(m.convPasteFailed(), { tone: 'info' });
			field?.focus();
		}
	}
	function onWindowPaste(event: ClipboardEvent) {
		if (isTyping(event.target) || document.querySelector('dialog[open]')) return;
		const value = event.clipboardData?.getData('text');
		if (!value?.trim()) return;
		event.preventDefault();
		fixed = false;
		arrive(value);
	}
	function onKeydown(event: KeyboardEvent) {
		const key = pageKey(event);
		if (key === '/') {
			event.preventDefault();
			field?.focus();
			field?.select();
		} else if (key && /^[1-6]$/.test(key)) pick(TOOL_IDS[Number(key) - 1]);
	}
	$effect(() =>
		shortcuts.register([
			{ keys: ['/'], label: m.convShortcutField },
			{ keys: ['Ctrl', 'V'], label: m.convShortcutPaste },
			{ keys: ['1', '–', '6'], label: m.convShortcutPick }
		])
	);

	// The address is read once and whenever somebody changes it by hand.
	let loaded = $state(false);
	function load() {
		const state = fromHash(window.location.hash);
		if (state) {
			({ tool, text, other, at } = state);
			fixed = true;
		}
		loaded = true;
	}
	$effect(load);
	$effect(() => {
		if (loaded) return keepInHash(toHash({ tool, text, other, at }));
	});

	function copyResult() {
		const url = new URL(window.location.href);
		url.hash = toHash({ tool, text, other, at });
		void copyText(url.href, m.docsLinkCopied(), m.toastCopyFailed());
	}

	/** What the text turned out to be, in words. */
	const kind = $derived.by(() => {
		if (tool === 'time') {
			const moment = readMoment(text);
			if (moment?.assumedUtc) return m.convKindDateUtc();
			const kinds = {
				seconds: m.convKindSeconds,
				milliseconds: m.convKindMillis,
				microseconds: m.convKindMicros,
				date: m.convKindDate
			};
			return kinds[moment?.source ?? 'date']();
		}
		if (tool === 'post') {
			const [post, more] = readPosts(text, today);
			return post && !more
				? m.convKindPost({ platform: PLATFORMS[post.platform].label })
				: m.convKindPostId();
		}
		if (tool === 'coords') {
			return parseMgrs(text)
				? m.convKindGrid()
				: coordsInLink(text)
					? m.convKindMap()
					: m.convKindCoords();
		}
		return { duration: m.convKindDuration, link: m.convKindLink, name: m.convKindName }[tool]();
	});

	/** The answer of each converter in a few words, so the list shows them all at once. */
	function glance(id: ToolId): string {
		if (!typed || (id !== tool && !fitting.includes(id))) return '';
		if (id === 'time') {
			const moment = readMoment(text);
			return moment ? utcStamp(moment.ms).slice(0, -3) : '';
		}
		if (id === 'post') {
			const [post] = readPosts(text, today);
			return post ? `${PLATFORMS[post.platform].label}, ${formatDateUtc(post.ms)}` : '';
		}
		if (id === 'coords') {
			const place = readPlace(text);
			return place ? `${place.lat.toFixed(3)}, ${place.lon.toFixed(3)}` : '';
		}
		if (id === 'duration') {
			const seconds = parseDuration(text);
			return seconds === null ? '' : spanText(seconds, localeState.value, 'short');
		}
		return id === 'link' ? (cleanLink(text)?.host ?? '') : skeleton(text);
	}

	const Icon = $derived(TOOLS[tool].icon);
</script>

<svelte:window onpaste={onWindowPaste} onkeydown={onKeydown} onhashchange={load} />

{#key localeState.value}
	<SeoHead title={m.convTitle()} description={m.convLead()} path="/socmed/converters" />

	<main class="mx-auto w-full max-w-6xl min-w-0 px-4 pt-8 pb-16 sm:px-6 sm:pt-10">
		<header class="max-w-2xl">
			<a href="/socmed" class="back">
				<IconArrowLeft class="size-4" aria-hidden="true" />
				{m.socmedTitle()}
			</a>
			<h1
				{@attach revealing({ y: 20 })}
				class="mt-2 text-3xl font-extrabold tracking-tight text-[var(--strong)] sm:text-4xl"
			>
				{m.convTitle()}
			</h1>
			<p
				{@attach revealing({ y: 16, delay: 60 })}
				class="mt-3 text-base leading-relaxed text-[var(--muted)]"
			>
				{m.convLead()}
			</p>
		</header>

		<div class="mt-6" {@attach revealing({ y: 12, delay: 100 })}>
			<div class="field">
				<IconScan class="hidden size-6 shrink-0 text-[var(--accent)] sm:block" aria-hidden="true" />
				<input
					bind:this={field}
					bind:value={text}
					oninput={onInput}
					onblur={() => (paused = true)}
					onkeydown={(event) => {
						if (event.key !== 'Escape' || !typed) return;
						event.preventDefault();
						clear();
					}}
					type="text"
					autocomplete="off"
					autocapitalize="off"
					spellcheck="false"
					enterkeyhint="done"
					aria-label={m.convField()}
					aria-describedby="conv-status"
					placeholder={m.convFieldShort()}
				/>
				{#if typed}
					<button
						type="button"
						class="clear"
						aria-label={m.convClear()}
						title={m.convClear()}
						onclick={clear}
					>
						<IconX class="size-5" aria-hidden="true" />
					</button>
				{:else}
					<button type="button" class="paste" onclick={paste}>
						<IconClipboard class="size-4" aria-hidden="true" />
						{m.convPaste()}
					</button>
				{/if}
			</div>

			<div class="reading">
				<p id="conv-status" role="status">
					{#if typed && readable}
						{m.convRead({ kind })}
					{:else if typed && alternatives.length}
						{m.convNotYet({ tool: TOOLS[tool].label() })}
					{:else if typed && paused}
						{m.convUnread()}
					{/if}
				</p>
				{#if !typed}
					<div class="offers is-examples" role="group" aria-label={m.convTry()}>
						<span>{m.convTry()}</span>
						{#each TOOL_IDS as id (id)}
							{const Mark = $derived(TOOLS[id].icon)}
							<button
								type="button"
								aria-label="{TOOLS[id].label()}: {TOOLS[id].example}"
								onclick={() => {
									fixed = false;
									arrive(TOOLS[id].example);
								}}
							>
								<Mark class="size-3.5 shrink-0" aria-hidden="true" />
								{TOOLS[id].short ?? TOOLS[id].example}
							</button>
						{/each}
					</div>
				{:else if alternatives.length}
					<div class="offers" role="group" aria-label={m.convAlso()}>
						<span>{m.convAlso()}</span>
						{#each alternatives as id (id)}
							{const Mark = $derived(TOOLS[id].icon)}
							<button type="button" onclick={() => pick(id)}>
								<Mark class="size-3.5" aria-hidden="true" />
								{TOOLS[id].label()}
							</button>
						{/each}
					</div>
				{/if}
			</div>
		</div>

		<div class="bench">
			<nav class="rail" aria-label={m.convPick()}>
				{#each TOOL_IDS as id, index (id)}
					{const Mark = $derived(TOOLS[id].icon)}
					{const answer = $derived(glance(id))}
					<button
						type="button"
						class={[tool === id && 'is-open', answer && 'has-answer']}
						aria-pressed={tool === id}
						onclick={() => pick(id)}
					>
						<Mark class="size-5 shrink-0" aria-hidden="true" />
						<span class="min-w-0 flex-1">
							<strong>{TOOLS[id].label()}</strong>
							<small>{answer || TOOLS[id].hint()}</small>
						</span>
						<kbd aria-hidden="true">{index + 1}</kbd>
					</button>
				{/each}
			</nav>
			<div class="picker">
				<FilterChips
					label={m.convPick()}
					value={tool}
					options={TOOL_IDS.map((id) => ({
						id,
						label: TOOLS[id].label(),
						icon: TOOLS[id].icon
					}))}
					onpick={pick}
				/>
			</div>

			<section class="panel" aria-labelledby="conv-panel">
				{#key tool}
					<div class="page-in">
						<header>
							<h2 id="conv-panel">
								<Icon class="size-5 text-[var(--accent)]" aria-hidden="true" />
								{TOOLS[tool].title()}
							</h2>
							{#if typed && readable}
								<button
									type="button"
									class="share"
									title={m.convCopyResultNote()}
									aria-label={m.convCopyResult()}
									onclick={copyResult}
								>
									<IconShare class="size-4" aria-hidden="true" />
								</button>
							{/if}
						</header>
						<p class="about">{TOOLS[tool].text()}</p>
						<div class="body">
							{#if tool === 'time'}
								<TimePanel bind:text bind:other {now} />
							{:else if tool === 'post'}
								<PostPanel bind:text bind:other bind:at now={today} />
							{:else if tool === 'coords'}
								<PlacePanel bind:text bind:other bind:at now={today} />
							{:else if tool === 'duration'}
								<DurationPanel {text} {now} />
							{:else if tool === 'link'}
								<LinkPanel {text} />
							{:else}
								<NamePanel {text} bind:other />
							{/if}
							{#if !readable && tool !== 'time'}
								<button
									type="button"
									class="example"
									onclick={() => {
										arrive(TOOLS[tool].example);
										fixed = true;
									}}
								>
									<small>{m.convTry()}</small>
									<code>{TOOLS[tool].example}</code>
								</button>
							{/if}
						</div>
					</div>
				{/key}
			</section>
		</div>
	</main>
{/key}

<style>
	.back {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.4rem;
		font-size: 0.9rem;
		font-weight: 700;
		color: var(--accent);
	}
	.back:hover {
		text-decoration: underline;
	}
	.field {
		display: flex;
		min-height: 4rem;
		align-items: center;
		gap: 0.75rem;
		border: 2px solid color-mix(in srgb, var(--accent) 45%, var(--line));
		border-radius: 1.25rem;
		background: var(--card);
		padding-inline: 1rem 0.55rem;
		transition:
			border-color 150ms ease,
			box-shadow 150ms ease;
	}
	.field:focus-within {
		border-color: var(--accent);
		box-shadow: 0 0 0 5px var(--ring);
	}
	.field input {
		min-width: 0;
		flex: 1;
		align-self: stretch;
		background: transparent;
		font-size: clamp(1rem, 0.9rem + 0.5vw, 1.2rem);
		font-weight: 600;
		color: var(--strong);
		outline: none;
		text-overflow: ellipsis;
	}
	.field input::placeholder {
		font-weight: 500;
		color: var(--muted);
		opacity: 1;
	}
	.paste,
	.clear {
		display: inline-flex;
		min-height: 2.875rem;
		flex: none;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
		border-radius: 0.9rem;
		font-size: 0.95rem;
		font-weight: 700;
		transition:
			background-color 150ms ease,
			filter 150ms ease,
			transform 150ms ease;
	}
	.paste {
		background: var(--accent);
		padding-inline: 1.1rem;
		color: var(--accent-ink);
	}
	.paste:hover {
		filter: brightness(1.08);
	}
	.paste:active {
		transform: scale(0.97);
	}
	.clear {
		width: 2.875rem;
		color: var(--muted);
	}
	.clear:hover {
		background: var(--bg-2);
		color: var(--strong);
	}
	.reading {
		display: flex;
		min-height: 2.75rem;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.35rem 1rem;
		margin-top: 0.5rem;
		padding-inline: 0.25rem;
	}
	.reading p {
		font-size: 0.95rem;
		font-weight: 600;
		color: var(--strong);
	}
	.reading p:empty {
		display: none;
	}
	.offers {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.1rem 0.25rem;
		font-size: 0.875rem;
		color: var(--muted);
	}
	.offers span {
		margin-right: 0.25rem;
	}
	.offers button {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.35rem;
		border-radius: 0.6rem;
		padding-inline: 0.55rem;
		font-weight: 700;
		color: var(--accent);
	}
	.offers button:hover {
		text-decoration: underline;
	}
	/* One line that scrolls, so the examples do not push the converter off a phone. */
	.is-examples {
		flex-wrap: nowrap;
		overflow-x: auto;
		margin-inline: -1rem;
		padding-inline: 1rem;
		scrollbar-width: none;
	}
	.is-examples > * {
		flex: none;
		white-space: nowrap;
	}
	.bench {
		display: grid;
		gap: 1rem;
		margin-top: 1rem;
	}
	.rail {
		display: none;
	}
	.picker {
		min-width: 0;
	}
	.panel {
		min-width: 0;
		border: 1px solid var(--line);
		border-radius: 1.35rem;
		background: var(--card);
		padding: 1.15rem;
	}
	.panel header {
		display: flex;
		min-height: 2.75rem;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
	}
	h2 {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		font-size: 1.25rem;
		font-weight: 800;
		letter-spacing: -0.02em;
		color: var(--strong);
	}
	.share {
		display: grid;
		width: 2.75rem;
		height: 2.75rem;
		flex: none;
		place-items: center;
		border: 1px solid var(--line);
		border-radius: 50%;
		color: var(--strong);
		transition: border-color 150ms ease;
	}
	.share:hover {
		border-color: var(--accent);
		color: var(--accent);
	}
	.about {
		max-width: 42rem;
		font-size: 0.95rem;
		color: var(--muted);
	}
	.body {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1.25rem;
		margin-top: 1.25rem;
	}
	.example {
		display: grid;
		gap: 0.25rem;
		border: 1px dashed color-mix(in srgb, var(--accent) 55%, var(--line));
		border-radius: 1rem;
		padding: 0.85rem 1rem;
		text-align: left;
		transition: background-color 150ms ease;
	}
	.example:hover {
		background: var(--accent-soft);
	}
	.example small {
		font-size: 0.8rem;
		font-weight: 700;
		color: var(--muted);
	}
	.example code {
		background: none;
		padding: 0;
		font-size: 1rem;
		color: var(--strong);
		overflow-wrap: anywhere;
	}
	@media (min-width: 48rem) {
		.is-examples {
			flex-wrap: wrap;
			margin-inline: 0;
			padding-inline: 0;
		}
	}
	@media (min-width: 64rem) {
		.bench {
			grid-template-columns: 18.5rem minmax(0, 1fr);
			align-items: start;
			gap: 1.5rem;
		}
		.picker {
			display: none;
		}
		.panel {
			padding: 1.6rem;
		}
		.rail {
			position: sticky;
			top: calc(var(--site-header) + 1rem);
			display: grid;
			gap: 0.3rem;
		}
		.rail button {
			display: flex;
			min-height: 3.75rem;
			align-items: center;
			gap: 0.8rem;
			border: 1px solid transparent;
			border-radius: 1rem;
			padding: 0.5rem 0.9rem;
			text-align: left;
			color: var(--muted);
			transition:
				background-color 150ms ease,
				border-color 150ms ease;
		}
		.rail button:hover {
			background: var(--accent-soft);
		}
		.rail strong {
			display: block;
			font-size: 0.95rem;
			color: var(--strong);
		}
		.rail small {
			display: block;
			overflow: hidden;
			font-size: 0.8rem;
			text-overflow: ellipsis;
			white-space: nowrap;
			color: var(--muted);
		}
		.rail .has-answer small {
			font-weight: 700;
			color: var(--accent);
		}
		.rail .is-open {
			border-color: var(--accent);
			background: var(--card);
			color: var(--accent);
		}
		kbd {
			border: 1px solid var(--line);
			border-radius: 0.4rem;
			padding: 0 0.4rem;
			font-family: inherit;
			font-size: 0.75rem;
			font-weight: 700;
			opacity: 0;
			transition: opacity 150ms ease;
		}
		.rail button:hover kbd,
		.rail button:focus-visible kbd {
			opacity: 1;
		}
	}
	@media (prefers-reduced-motion: no-preference) {
		.page-in {
			animation: in 220ms cubic-bezier(0.22, 1, 0.36, 1);
		}
	}
	@keyframes in {
		from {
			opacity: 0;
			transform: translateY(8px);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.field,
		.paste,
		.clear,
		.rail button {
			transition: none;
		}
		.paste:active {
			transform: none;
		}
	}
</style>
