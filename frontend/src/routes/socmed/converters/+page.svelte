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
	import PageHeader from '#lib/PageHeader.svelte';
	import PageShell from '#lib/PageShell.svelte';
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

	<PageShell>
		<PageHeader
			title={m.convTitle()}
			lead={m.convLead()}
			back={{ href: '/socmed', label: m.socmedTitle() }}
		/>

		<div class="mt-6" {@attach revealing({ y: 12, delay: 100 })}>
			<div
				class="flex min-h-16 items-center gap-3 rounded-[1.25rem] border-2 [border-color:color-mix(in_srgb,var(--accent)_45%,var(--line))] bg-card pr-[0.55rem] pl-4 transition-[border-color,box-shadow] duration-150 ease-[ease] focus-within:border-accent focus-within:[box-shadow:0_0_0_5px_var(--ring)] motion-reduce:transition-none"
			>
				<IconScan class="hidden size-6 shrink-0 text-accent sm:block" aria-hidden="true" />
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
					class="min-w-0 flex-1 self-stretch bg-transparent text-[clamp(1rem,0.9rem_+_0.5vw,1.2rem)] font-semibold text-strong outline-none text-ellipsis placeholder:font-medium placeholder:text-muted placeholder:opacity-100"
					aria-label={m.convField()}
					aria-describedby="conv-status"
					placeholder={m.convFieldShort()}
				/>
				{#if typed}
					<button
						type="button"
						class="inline-flex min-h-[2.875rem] w-[2.875rem] flex-none items-center justify-center gap-2 rounded-[0.9rem] text-[0.95rem] font-bold text-muted transition-[background-color,filter,scale] duration-150 ease-[ease] hover:bg-page-2 hover:text-strong motion-reduce:transition-none"
						aria-label={m.convClear()}
						title={m.convClear()}
						onclick={clear}
					>
						<IconX class="size-5" aria-hidden="true" />
					</button>
				{:else}
					<button
						type="button"
						class="inline-flex min-h-[2.875rem] flex-none items-center justify-center gap-2 rounded-[0.9rem] bg-accent px-[1.1rem] text-[0.95rem] font-bold text-accent-ink transition-[background-color,filter,scale] duration-150 ease-[ease] hover:brightness-[1.08] motion-safe:active:scale-[0.97] motion-reduce:transition-none"
						onclick={paste}
					>
						<IconClipboard class="size-4" aria-hidden="true" />
						{m.convPaste()}
					</button>
				{/if}
			</div>

			<div class="mt-2 flex min-h-11 flex-wrap items-center gap-x-4 gap-y-[0.35rem] px-1">
				<p
					id="conv-status"
					role="status"
					class="text-[0.95rem] font-semibold text-strong empty:hidden"
				>
					{#if typed && readable}
						{m.convRead({ kind })}
					{:else if typed && alternatives.length}
						{m.convNotYet({ tool: TOOLS[tool].label() })}
					{:else if typed && paused}
						{m.convUnread()}
					{/if}
				</p>
				{#if !typed}
					<div
						class="flex flex-nowrap items-center gap-x-1 gap-y-[0.1rem] overflow-x-auto -mx-4 px-4 text-sm text-muted [scrollbar-width:none] md:flex-wrap md:mx-0 md:px-0"
						role="group"
						aria-label={m.convTry()}
					>
						<span class="mr-1 flex-none whitespace-nowrap">{m.convTry()}</span>
						{#each TOOL_IDS as id (id)}
							{const Mark = $derived(TOOLS[id].icon)}
							<button
								type="button"
								class="inline-flex min-h-11 flex-none items-center gap-[0.35rem] whitespace-nowrap rounded-[0.6rem] px-[0.55rem] font-bold text-accent hover:underline"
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
					<div
						class="flex flex-wrap items-center gap-x-1 gap-y-[0.1rem] text-sm text-muted"
						role="group"
						aria-label={m.convAlso()}
					>
						<span class="mr-1">{m.convAlso()}</span>
						{#each alternatives as id (id)}
							{const Mark = $derived(TOOLS[id].icon)}
							<button
								type="button"
								class="inline-flex min-h-11 items-center gap-[0.35rem] rounded-[0.6rem] px-[0.55rem] font-bold text-accent hover:underline"
								onclick={() => pick(id)}
							>
								<Mark class="size-3.5" aria-hidden="true" />
								{TOOLS[id].label()}
							</button>
						{/each}
					</div>
				{/if}
			</div>
		</div>

		<div class="mt-4 grid gap-4 lg:grid-cols-[18.5rem_minmax(0,1fr)] lg:items-start lg:gap-6">
			<nav
				class="hidden lg:sticky lg:top-[calc(var(--site-header)_+_1rem)] lg:grid lg:gap-[0.3rem]"
				aria-label={m.convPick()}
			>
				{#each TOOL_IDS as id, index (id)}
					{const Mark = $derived(TOOLS[id].icon)}
					{const answer = $derived(glance(id))}
					<button
						type="button"
						class={[
							'group lg:flex lg:min-h-[3.75rem] lg:items-center lg:gap-[0.8rem] lg:rounded-2xl lg:border lg:px-[0.9rem] lg:py-2 lg:text-left motion-safe:lg:[transition:background-color_150ms_ease,border-color_150ms_ease] lg:hover:bg-accent-soft',
							tool === id
								? 'lg:border-accent lg:bg-card lg:text-accent'
								: 'lg:border-transparent lg:text-muted'
						]}
						aria-pressed={tool === id}
						onclick={() => pick(id)}
					>
						<Mark class="size-5 shrink-0" aria-hidden="true" />
						<span class="min-w-0 flex-1">
							<strong class="lg:block lg:text-[0.95rem] lg:text-strong">{TOOLS[id].label()}</strong>
							<small
								class={[
									'lg:block lg:overflow-hidden lg:text-ellipsis lg:whitespace-nowrap lg:text-[0.8rem]',
									answer ? 'lg:font-bold lg:text-accent' : 'lg:text-muted'
								]}>{answer || TOOLS[id].hint()}</small
							>
						</span>
						<kbd
							class="lg:rounded-[0.4rem] lg:border lg:border-line lg:px-[0.4rem] lg:py-0 lg:[font-family:inherit] lg:text-xs lg:font-bold lg:opacity-0 lg:transition-opacity lg:duration-150 lg:ease-[ease] lg:group-hover:opacity-100 lg:group-focus-visible:opacity-100"
							aria-hidden="true">{index + 1}</kbd
						>
					</button>
				{/each}
			</nav>
			<div class="min-w-0 lg:hidden">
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

			<section
				class="min-w-0 rounded-[1.35rem] border border-line bg-card p-[1.15rem] lg:p-[1.6rem]"
				aria-labelledby="conv-panel"
			>
				{#key tool}
					<div class="motion-safe:animate-[in_220ms_cubic-bezier(0.22,1,0.36,1)]">
						<header class="flex min-h-11 items-center justify-between gap-3">
							<h2
								id="conv-panel"
								class="flex items-center gap-[0.6rem] text-xl font-extrabold tracking-[-0.02em] text-strong"
							>
								<Icon class="size-5 text-accent" aria-hidden="true" />
								{TOOLS[tool].title()}
							</h2>
							{#if typed && readable}
								<button
									type="button"
									class="grid size-11 flex-none place-items-center rounded-full border border-line text-strong transition-[border-color] duration-150 ease-[ease] hover:border-accent hover:text-accent"
									title={m.convCopyResultNote()}
									aria-label={m.convCopyResult()}
									onclick={copyResult}
								>
									<IconShare class="size-4" aria-hidden="true" />
								</button>
							{/if}
						</header>
						<p class="max-w-[42rem] text-[0.95rem] text-muted">{TOOLS[tool].text()}</p>
						<div class="mt-5 grid grid-cols-[minmax(0,1fr)] gap-5">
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
									class="grid gap-1 rounded-2xl border border-dashed [border-color:color-mix(in_srgb,var(--accent)_55%,var(--line))] px-4 py-[0.85rem] text-left transition-[background-color] duration-150 ease-[ease] hover:bg-accent-soft"
									onclick={() => {
										arrive(TOOLS[tool].example);
										fixed = true;
									}}
								>
									<small class="text-[0.8rem] font-bold text-muted">{m.convTry()}</small>
									<code class="bg-transparent p-0 text-[1rem] text-strong [overflow-wrap:anywhere]"
										>{TOOLS[tool].example}</code
									>
								</button>
							{/if}
						</div>
					</div>
				{/key}
			</section>
		</div>
	</PageShell>
{/key}

<style>
	@keyframes -global-in {
		from {
			opacity: 0;
			transform: translateY(8px);
		}
	}
</style>
