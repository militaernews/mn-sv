<script lang="ts">
	import IconSearch from '~icons/lucide/search';
	import IconCornerDownLeft from '~icons/lucide/corner-down-left';
	import IconFileText from '~icons/lucide/file-text';
	import IconWrench from '~icons/lucide/wrench';
	import { openHref } from './navigate.js';
	import { focusTrap } from './focusTrap.js';
	import { PROJECTS } from './projects.js';
	import type { DocMeta } from './docsMeta.js';
	import { contentLang, localeState } from './locale.svelte.js';
	import { m } from './paraglide/messages.js';

	type Item = { kind: 'tool' | 'doc'; title: string; text: string; href: string; meta: string };

	let open = $state(false);
	let q = $state('');
	let active = $state(0);
	let inputEl = $state<HTMLInputElement | null>(null);
	const lang = $derived(contentLang(localeState.value));
	// The docs list is a few kB of metadata from the server; it loads on first
	// open instead of bundling every markdown page into the browser.
	let docList = $state<DocMeta[]>([]);
	let docsLoading: Promise<void> | null = null;
	function loadDocs() {
		docsLoading ??= fetch('/api/docs')
			.then((response) => (response.ok ? (response.json() as Promise<DocMeta[]>) : []))
			.then((list) => {
				docList = list;
			})
			.catch(() => {});
	}

	const all = $derived.by<Item[]>(() => {
		const tools: Item[] = PROJECTS.filter((p) => p.kind !== 'guide').map((p) => ({
			kind: 'tool',
			title: p.text[lang].name,
			text: p.text[lang].description,
			href: p.href,
			meta: p.kind
		}));
		const docs: Item[] = docList.map((d) => ({
			kind: 'doc',
			title: d.text[lang].name,
			text: d.text[lang].summary,
			href: `/docs/${d.slug}`,
			meta: d.section
		}));
		return [...tools, ...docs];
	});

	const items = $derived.by(() => {
		const needle = q.trim().toLowerCase();
		const list = !needle
			? all
			: all.filter((i) => (i.title + ' ' + i.text + ' ' + i.meta).toLowerCase().includes(needle));
		return list.slice(0, 14);
	});

	const kindLabel = (item: Item) =>
		item.kind === 'doc'
			? m.navDocs()
			: item.meta === 'bot'
				? m.uiBotsTitle()
				: item.meta === 'game'
					? m.uiGamesTitle()
					: m.uiToolsTitle();

	function show() {
		loadDocs();
		open = true;
		q = '';
		active = 0;
		requestAnimationFrame(() => inputEl?.focus());
	}
	function hide() {
		open = false;
		q = '';
	}

	function go(item: Item) {
		hide();
		// Bots, games and code live on other sites; goto() only handles this one.
		void openHref(item.href);
	}

	function onWindowKeydown(e: KeyboardEvent) {
		if (e.key === 'k' && (e.metaKey || e.ctrlKey)) {
			e.preventDefault();
			open ? hide() : show();
			return;
		}
		if (!open) return;
		if (e.key === 'Escape') {
			e.preventDefault();
			hide();
		} else if (e.key === 'ArrowDown') {
			e.preventDefault();
			active = Math.min(active + 1, Math.max(0, items.length - 1));
		} else if (e.key === 'ArrowUp') {
			e.preventDefault();
			active = Math.max(active - 1, 0);
		} else if (e.key === 'Enter') {
			const item = items[active];
			if (item) {
				e.preventDefault();
				go(item);
			}
		}
	}

	$effect(() => {
		// keep active in range
		if (active >= items.length) active = Math.max(0, items.length - 1);
	});

	$effect(() => {
		const handler = () => show();
		window.addEventListener('open-command-palette', handler);
		return () => window.removeEventListener('open-command-palette', handler);
	});
</script>

<svelte:window onkeydown={onWindowKeydown} />

{#if open}
	<div
		class="cp-backdrop"
		role="presentation"
		onclick={(e) => {
			if (e.target === e.currentTarget) hide();
		}}
	>
		<div
			class="cp"
			role="dialog"
			aria-modal="true"
			aria-label={m.cmdPalette()}
			tabindex="-1"
			use:focusTrap
		>
			<label class="cp-input-row">
				<IconSearch class="size-4 shrink-0 text-[var(--muted)]" aria-hidden="true" />
				<input
					bind:this={inputEl}
					bind:value={q}
					type="text"
					placeholder={m.cmdPalettePlaceholder()}
					aria-label={m.cmdPalettePlaceholder()}
					class="cp-input"
					oninput={() => (active = 0)}
				/>
				<kbd class="cp-kbd">Esc</kbd>
			</label>
			<div class="cp-list" role="listbox">
				{#if items.length === 0}
					<p class="cp-empty">{m.cmdPaletteEmpty()}</p>
				{:else}
					{#each items as item, i (item.kind + ':' + item.href)}
						<button
							type="button"
							role="option"
							aria-selected={i === active}
							class="cp-item {i === active ? 'is-active' : ''}"
							onmouseenter={() => (active = i)}
							onclick={() => go(item)}
						>
							<span class="cp-icon">
								{#if item.kind === 'doc'}
									<IconFileText class="size-4" aria-hidden="true" />
								{:else}
									<IconWrench class="size-4" aria-hidden="true" />
								{/if}
							</span>
							<span class="cp-body">
								<span class="cp-title">{item.title}</span>
								<span class="cp-text">{item.text}</span>
							</span>
							<span class="cp-meta">{kindLabel(item)}</span>
						</button>
					{/each}
				{/if}
			</div>
			<div class="cp-foot">
				<span><kbd>↑↓</kbd> {m.cmdPaletteNav()}</span>
				<span><kbd>↵</kbd> {m.cmdPaletteOpen()}</span>
				<span><kbd>Esc</kbd> {m.cmdPaletteClose()}</span>
			</div>
		</div>
	</div>
{/if}

<style>
	.cp-backdrop {
		position: fixed;
		inset: 0;
		z-index: 80;
		display: grid;
		place-items: start center;
		padding: min(12vh, 6rem) 1rem 1rem;
		background: rgb(4 10 20 / 0.45);
		backdrop-filter: blur(6px);
		-webkit-backdrop-filter: blur(6px);
	}
	.cp {
		width: min(42rem, 100%);
		overflow: hidden;
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: color-mix(in srgb, var(--bg) 92%, white 8%);
		box-shadow: 0 24px 80px rgb(0 0 0 / 0.28);
		animation: cp-in 160ms ease-out;
	}
	@keyframes cp-in {
		from {
			opacity: 0;
			transform: translateY(-8px) scale(0.985);
		}
		to {
			opacity: 1;
			transform: translateY(0) scale(1);
		}
	}
	.cp-input-row {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		padding: 0.9rem 1rem;
		border-bottom: 1px solid var(--line);
	}
	.cp-input {
		flex: 1;
		min-width: 0;
		background: transparent;
		color: var(--strong);
		font-size: 0.95rem;
		outline: none;
	}
	.cp-input::placeholder {
		color: var(--muted);
	}
	.cp-kbd,
	.cp-foot kbd {
		border: 1px solid var(--line);
		border-bottom-width: 2px;
		border-radius: 0.35rem;
		background: var(--card);
		padding: 0.05rem 0.35rem;
		font-size: 0.68rem;
		font-weight: 700;
		color: var(--muted);
		font-family: inherit;
	}
	.cp-list {
		max-height: min(24rem, 52vh);
		overflow-y: auto;
		padding: 0.35rem;
	}
	.cp-empty {
		padding: 1.5rem 1rem;
		text-align: center;
		color: var(--muted);
		font-size: 0.9rem;
	}
	.cp-item {
		display: flex;
		width: 100%;
		align-items: center;
		gap: 0.75rem;
		padding: 0.7rem 0.75rem;
		border: 0;
		border-radius: 0.7rem;
		background: transparent;
		text-align: left;
		cursor: pointer;
		transition: background-color 120ms ease;
	}
	.cp-item:hover,
	.cp-item.is-active {
		background: var(--accent-soft);
	}
	.cp-icon {
		display: grid;
		place-items: center;
		width: 2rem;
		height: 2rem;
		flex-shrink: 0;
		border-radius: 0.55rem;
		background: var(--card);
		color: var(--accent);
	}
	.cp-body {
		min-width: 0;
		flex: 1;
	}
	.cp-title {
		display: block;
		font-size: 0.88rem;
		font-weight: 700;
		color: var(--strong);
	}
	.cp-text {
		display: block;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-size: 0.75rem;
		color: var(--muted);
	}
	.cp-meta {
		flex-shrink: 0;
		font-size: 0.68rem;
		font-weight: 700;
		color: var(--muted);
		text-transform: uppercase;
		letter-spacing: 0.03em;
	}
	.cp-foot {
		display: flex;
		flex-wrap: wrap;
		gap: 0.9rem;
		padding: 0.65rem 1rem;
		border-top: 1px solid var(--line);
		background: var(--card);
		font-size: 0.72rem;
		color: var(--muted);
	}
	.cp-foot span {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
	}
</style>
