<script lang="ts">
	/** One field for what somebody knows. It asks Google for one platform and shows the query
	 *  piece by piece while it is typed; the page lists every other search that fits. */
	import IconArrow from '~icons/lucide/arrow-up-right';
	import IconCopy from '~icons/lucide/copy';
	import IconFacebook from '~icons/lucide/facebook';
	import IconGlobe from '~icons/lucide/globe';
	import IconInstagram from '~icons/lucide/instagram';
	import IconMessage from '~icons/lucide/message-circle';
	import IconMusic from '~icons/lucide/music-2';
	import IconSearch from '~icons/lucide/search';
	import IconSend from '~icons/lucide/send';
	import IconTune from '~icons/lucide/sliders-horizontal';
	import IconTwitter from '~icons/lucide/twitter';
	import IconX from '~icons/lucide/x';
	import IconYoutube from '~icons/lucide/youtube';
	import FilterChips from '#lib/FilterChips.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { copyText } from '#lib/toast.svelte.js';
	import OperatorList from './OperatorList.svelte';
	import { FACT_KINDS } from './facts.js';
	import { known, rememberPlatform, searchLog } from './memory.svelte.js';
	import {
		QUICK_PLATFORMS,
		ownSearchUrl,
		quickSearchUrl,
		quickTokens,
		type QuickRefine
	} from './search.js';
	import { FACT_LABEL } from './wording.js';

	let { platform = $bindable() }: { platform: string } = $props();

	const ICON: Record<string, typeof IconGlobe> = {
		x: IconTwitter,
		telegram: IconSend,
		facebook: IconFacebook,
		instagram: IconInstagram,
		tiktok: IconMusic,
		youtube: IconYoutube,
		reddit: IconMessage
	};
	const FILES = ['pdf', 'doc', 'xls', 'ppt', 'csv', 'kml'];
	const EXAMPLES = ['@NATO', '"fog of war"', '48.8584, 2.2945', 'nato.int'];

	let field = $state<HTMLInputElement>();
	let refine = $state<Required<QuickRefine>>({
		exact: false,
		without: '',
		after: '',
		before: '',
		filetype: ''
	});

	const chips = $derived(
		QUICK_PLATFORMS.map((item) => ({
			id: item.id,
			label: item.id === 'web' ? m.socmedPlatformWeb() : item.label,
			icon: ICON[item.id] ?? IconGlobe
		}))
	);
	const chosen = $derived(QUICK_PLATFORMS.find((item) => item.id === platform));
	const refined = $derived(Object.values(refine).filter(Boolean).length);
	const waiting = $derived(!known.query.trim());
	/** Before anything is typed, an example shows what the preview is for. */
	const tokens = $derived(
		waiting ? quickTokens(EXAMPLES[1], platform) : quickTokens(known.query, platform, refine)
	);
	const url = $derived(quickSearchUrl(known.query, platform, refine));
	const own = $derived(ownSearchUrl(known.query, platform, refine));
	const operators = $derived([
		...new Set(
			tokens.flatMap(({ text, operator }) => [
				...(operator ? [operator] : []),
				...(/\sOR\s/.test(text) ? (['or'] as const) : [])
			])
		)
	]);
	const readings = $derived(FACT_KINDS.filter((kind) => known.facts[kind]));

	const note = (address: string) =>
		searchLog.add({
			id: `quick/${platform}`,
			label: m.socmedSearchTitle(),
			context: chosen?.label ?? '',
			url: address
		});

	function submit(event: SubmitEvent) {
		event.preventDefault();
		if (!url) return field?.focus();
		window.open(url, '_blank', 'noopener');
		note(url);
	}

	function tryOut(text: string) {
		known.ask(text);
		field?.focus();
	}
</script>

<section class="quick" aria-labelledby="quick-title">
	<form onsubmit={submit}>
		<div>
			<h2 id="quick-title">{m.socmedSearchTitle()}</h2>
			<p class="sub">{m.socmedSearchText()}</p>
		</div>

		<div class="field">
			<IconSearch class="lens size-5 shrink-0" aria-hidden="true" />
			<input
				bind:this={field}
				value={known.query}
				oninput={(event) => known.ask(event.currentTarget.value)}
				type="search"
				aria-label={m.socmedSearchPlaceholder()}
				placeholder={m.socmedSearchPlaceholder()}
				autocomplete="off"
				autocapitalize="off"
				spellcheck="false"
				enterkeyhint="search"
			/>
			{#if known.query}
				<button type="button" class="empty" aria-label={m.searchClear()} onclick={() => tryOut('')}>
					<IconX class="size-4" aria-hidden="true" />
				</button>
			{/if}
			<button type="submit" class="search">
				{m.socmedSearch()}
				<IconArrow class="size-4" aria-hidden="true" />
				<span class="sr-only">({m.socmedNewTab()})</span>
			</button>
		</div>

		<div class="read">
			{#if readings.length}
				<span>{m.socmedReadAs()}</span>
				{#each readings as kind (kind)}
					<button
						type="button"
						aria-label={m.socmedForget({ fact: FACT_LABEL[kind]() })}
						title={m.socmedForget({ fact: FACT_LABEL[kind]() })}
						onclick={() => known.set(kind, '')}
					>
						{FACT_LABEL[kind]()}
						<IconX class="size-3.5" aria-hidden="true" />
					</button>
				{/each}
			{:else}
				<span>{m.convTry()}</span>
				{#each EXAMPLES as example (example)}
					<button type="button" onclick={() => tryOut(example)}>{example}</button>
				{/each}
			{/if}
		</div>

		<FilterChips
			options={chips}
			bind:value={platform}
			label={m.socmedPlatform()}
			onpick={rememberPlatform}
			small
		/>

		<details>
			<summary>
				<IconTune class="size-4" aria-hidden="true" />
				{m.socmedRefine()}
				{#if refined}<span class="count">{refined}</span>{/if}
			</summary>
			<div class="refine">
				<label class="check">
					<input type="checkbox" class="checkbox checkbox-primary" bind:checked={refine.exact} />
					{m.socmedRefineExact()}
				</label>
				<label>
					{m.socmedRefineWithout()}
					<input
						type="text"
						bind:value={refine.without}
						autocomplete="off"
						autocapitalize="off"
						spellcheck="false"
					/>
				</label>
				<label>
					{m.socmedRefineType()}
					<select bind:value={refine.filetype}>
						<option value="">{m.socmedRefineAny()}</option>
						{#each FILES as type (type)}<option value={type}>{type.toUpperCase()}</option>{/each}
					</select>
				</label>
				<label>
					{m.socmedRefineAfter()}
					<input type="date" bind:value={refine.after} max={refine.before || undefined} />
				</label>
				<label>
					{m.socmedRefineBefore()}
					<input type="date" bind:value={refine.before} min={refine.after || undefined} />
				</label>
			</div>
		</details>
	</form>

	<div class={['preview', waiting && 'is-waiting']}>
		<h3>{waiting ? m.socmedPreviewExample() : m.socmedPreview()}</h3>
		<p class="query" translate="no">
			<span class="host">google.com</span>
			{#each tokens as token, index (index)}
				<span class={['piece', token.operator && 'is-operator']}>{token.text}</span>
			{/each}
		</p>
		{#if operators.length}<OperatorList ids={operators} />{/if}
		{#if !waiting}
			<div class="links">
				<button
					type="button"
					onclick={() => copyText(url, m.docsLinkCopied(), m.toastCopyFailed())}
				>
					<IconCopy class="size-4" aria-hidden="true" />{m.socmedCopyUrl()}
				</button>
				{#if own}
					<a href={own} target="_blank" rel="noopener noreferrer" onclick={() => note(own)}>
						{m.socmedOnItself({ platform: chosen?.label ?? '' })}
						<IconArrow class="size-4" aria-hidden="true" />
						<span class="sr-only">({m.socmedNewTab()})</span>
					</a>
				{/if}
			</div>
		{/if}
	</div>
</section>

<style>
	.quick {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		overflow: clip;
		border: 1px solid var(--line);
		border-radius: 1.25rem;
		background: var(--card);
	}
	form {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		align-content: start;
		gap: 0.9rem;
		padding: 1.15rem;
	}
	h2 {
		font-size: 1.15rem;
		font-weight: 800;
		color: var(--strong);
	}
	.sub {
		font-size: 0.875rem;
		line-height: 1.5;
		color: var(--muted);
	}
	.field {
		display: flex;
		min-height: 3.5rem;
		align-items: center;
		gap: 0.6rem;
		border: 1.5px solid var(--line);
		border-radius: 1rem;
		background: var(--bg-2);
		padding: 0.3rem 0.35rem 0.3rem 0.95rem;
		transition:
			border-color 150ms ease,
			box-shadow 150ms ease;
	}
	.field:focus-within {
		border-color: var(--accent);
		box-shadow: 0 0 0 4px var(--ring);
	}
	.field :global(.lens) {
		color: var(--accent);
	}
	.field input {
		min-width: 0;
		flex: 1;
		align-self: stretch;
		appearance: none;
		background: transparent;
		font-size: 1.05rem;
		font-weight: 600;
		text-overflow: ellipsis;
		color: var(--strong);
		outline: none;
	}
	.field input::-webkit-search-cancel-button {
		display: none;
	}
	.field input::placeholder {
		font-weight: 500;
		color: var(--muted);
		opacity: 1;
	}
	.empty {
		display: grid;
		width: 2.75rem;
		height: 2.75rem;
		flex: none;
		place-items: center;
		border-radius: 0.7rem;
		color: var(--muted);
	}
	.empty:hover {
		color: var(--strong);
	}
	.search {
		display: inline-flex;
		min-height: 2.85rem;
		flex: none;
		align-items: center;
		gap: 0.35rem;
		border-radius: 0.75rem;
		background: var(--accent);
		padding-inline: 1rem;
		font-size: 0.95rem;
		font-weight: 700;
		color: var(--accent-ink);
		transition:
			filter 150ms ease,
			transform 150ms ease;
	}
	.search:hover {
		filter: brightness(1.08);
	}
	.search:active {
		transform: scale(0.97);
	}
	.read {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.4rem;
		min-height: 2.25rem;
		font-size: 0.8rem;
		color: var(--muted);
	}
	.read button {
		position: relative;
		display: inline-flex;
		min-height: 2.1rem;
		align-items: center;
		gap: 0.3rem;
		border-radius: 999px;
		background: var(--accent-soft);
		padding-inline: 0.75rem 0.6rem;
		font-weight: 700;
		color: var(--accent);
	}
	/* 44 px to hit without a taller row. */
	.read button::after {
		content: '';
		position: absolute;
		inset: -0.35rem 0;
	}
	.read button:hover {
		background: color-mix(in srgb, var(--accent) 22%, transparent);
	}
	summary {
		display: inline-flex;
		min-height: 2.75rem;
		cursor: pointer;
		align-items: center;
		gap: 0.45rem;
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--accent);
	}
	.count {
		border-radius: 999px;
		background: var(--accent);
		padding: 0 0.45rem;
		font-size: 0.72rem;
		color: var(--accent-ink);
	}
	.refine {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.75rem;
		padding-top: 0.35rem;
	}
	.refine label {
		display: grid;
		gap: 0.3rem;
		min-width: 0;
		font-size: 0.8rem;
		font-weight: 700;
		color: var(--strong);
	}
	.refine .check {
		display: flex;
		grid-column: 1 / -1;
		min-height: 2.75rem;
		cursor: pointer;
		align-items: center;
		gap: 0.6rem;
		font-size: 0.9rem;
	}
	.refine label:not(.check) :is(input, select) {
		width: 100%;
		min-width: 0;
		height: 2.75rem;
		border: 1px solid var(--line);
		border-radius: 0.75rem;
		background: var(--bg-2);
		padding-inline: 0.75rem;
		font-size: 1rem;
		font-weight: 500;
		color: var(--strong);
	}
	.refine label:not(.check) :is(input, select):focus-visible {
		border-color: var(--accent);
		outline: none;
		box-shadow: 0 0 0 4px var(--ring);
	}
	.preview {
		display: grid;
		align-content: start;
		gap: 0.85rem;
		border-top: 1px solid var(--line);
		background: color-mix(in srgb, var(--accent-soft) 35%, transparent);
		padding: 1.15rem;
	}
	/* The example needs a place beside the form; below it, it would only be in the way. */
	@media (max-width: 61.99rem) {
		.preview.is-waiting {
			display: none;
		}
	}
	.is-waiting .query,
	.is-waiting :global(dl) {
		opacity: 0.75;
	}
	.preview h3 {
		font-size: 0.8rem;
		font-weight: 700;
		color: var(--muted);
	}
	.query {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.35rem;
		font-family: ui-monospace, monospace;
		font-size: 0.85rem;
		line-height: 1.5;
	}
	.host {
		color: var(--muted);
	}
	.piece {
		max-width: 100%;
		border-radius: 0.5rem;
		border: 1px solid var(--line);
		background: var(--card);
		padding: 0.15rem 0.5rem;
		font-weight: 700;
		overflow-wrap: anywhere;
		color: var(--strong);
	}
	.is-operator {
		border-color: color-mix(in srgb, var(--accent) 45%, var(--line));
		color: var(--accent);
	}
	.links {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}
	.links > * {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.4rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--card);
		padding-inline: 1rem;
		font-size: 0.85rem;
		font-weight: 700;
		color: var(--strong);
		transition:
			border-color 150ms ease,
			color 150ms ease;
	}
	.links > *:hover {
		border-color: var(--accent);
		color: var(--accent);
	}
	@media (min-width: 40rem) {
		form,
		.preview {
			padding: 1.4rem 1.5rem;
		}
		.refine {
			grid-template-columns: repeat(4, minmax(0, 1fr));
		}
	}
	@media (min-width: 62rem) {
		.quick {
			grid-template-columns: minmax(0, 1.65fr) minmax(17rem, 1fr);
		}
		.preview {
			display: grid;
			border-top: 0;
			border-left: 1px solid var(--line);
		}
	}
	/* On a small phone the text needs the room of the icons. */
	@media (max-width: 26rem) {
		.field :global(.lens),
		.search :global(svg) {
			display: none;
		}
		.search {
			padding-inline: 0.85rem;
		}
	}
	@media (prefers-reduced-motion: no-preference) {
		.piece {
			animation: piece-in 200ms cubic-bezier(0.22, 1, 0.36, 1);
		}
	}
	@keyframes piece-in {
		from {
			opacity: 0;
			transform: translateY(5px) scale(0.96);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.field,
		.search,
		.links > * {
			transition: none;
		}
		.search:active {
			transform: none;
		}
	}
</style>
