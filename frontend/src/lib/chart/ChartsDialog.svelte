<script lang="ts">
	/** All kept charts and the examples, as thumbnails to pick from. */
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { toasts } from '#lib/toast.svelte.js';
	import IconCopy from '~icons/lucide/copy';
	import IconPlus from '~icons/lucide/plus';
	import IconTrash from '~icons/lucide/trash-2';
	import IconX from '~icons/lucide/x';
	import ChartMini from './ChartMini.svelte';
	import { EXAMPLES, charts, usualFormat } from './charts.svelte.js';
	import { newDoc, type ChartDoc } from './model.js';
	import { TYPES } from './wording.js';

	let { open = $bindable(), onopened }: { open: boolean; onopened: (tab?: 'data') => void } =
		$props();

	let dialog = $state<HTMLDialogElement>();
	$effect(() => {
		if (!dialog) return;
		if (open && !dialog.open) dialog.showModal();
		if (!open && dialog.open) dialog.close();
	});

	const nameOf = (doc: ChartDoc) => doc.title.trim() || m.chUntitled();
	const when = $derived(
		new Intl.DateTimeFormat(localeState.value, {
			day: 'numeric',
			month: 'short',
			hour: '2-digit',
			minute: '2-digit'
		})
	);

	function start(doc: ChartDoc, untouched = false) {
		charts.start(doc, untouched);
		open = false;
		onopened(untouched ? undefined : 'data');
	}
	function pick(id: string) {
		charts.open(id);
		open = false;
		onopened();
	}
	function remove(id: string) {
		const restore = charts.remove(id);
		toasts.show(m.chDeleted(), { action: { label: m.toastUndo(), run: restore } });
	}
</script>

<dialog
	bind:this={dialog}
	class="shelf"
	closedby="any"
	aria-labelledby="shelf-title"
	onclose={() => (open = false)}
>
	<header>
		<div>
			<h2 id="shelf-title">{m.chMine()}</h2>
			<p>{m.chMineHint()}</p>
		</div>
		<button type="button" class="quiet" aria-label={m.uiClose()} onclick={() => (open = false)}>
			<IconX class="size-5" aria-hidden="true" />
		</button>
	</header>

	{#if open}
		<ul>
			<li>
				<button
					type="button"
					class="open is-new"
					onclick={() => start(newDoc({ format: usualFormat() }))}
				>
					<span class="frame"><IconPlus class="size-7" aria-hidden="true" /></span>
					<b>{m.chBlank()}</b>
				</button>
			</li>
			{#each charts.list as entry (entry.id)}
				<li>
					<button
						type="button"
						class={['open', entry.id === charts.openId && 'is-open']}
						onclick={() => pick(entry.id)}
					>
						<span class="frame"><ChartMini doc={entry.doc} width={200} height={112} /></span>
						<b>{nameOf(entry.doc)}</b>
						<small>
							{entry.id === charts.openId ? m.chOpenNow() : when.format(entry.at)}
						</small>
					</button>
					<div class="extras">
						<button
							type="button"
							class="quiet"
							title={m.chDuplicate({ name: nameOf(entry.doc) })}
							aria-label={m.chDuplicate({ name: nameOf(entry.doc) })}
							onclick={() => start(entry.doc)}
						>
							<IconCopy class="size-4" aria-hidden="true" />
						</button>
						<button
							type="button"
							class="quiet"
							title={m.chDelete({ name: nameOf(entry.doc) })}
							aria-label={m.chDelete({ name: nameOf(entry.doc) })}
							onclick={() => remove(entry.id)}
						>
							<IconTrash class="size-4" aria-hidden="true" />
						</button>
					</div>
				</li>
			{/each}
		</ul>
		{#if !charts.list.length}<p class="none">{m.chMineEmpty()}</p>{/if}

		<h2>{m.chExamples()}</h2>
		<ul>
			{#each EXAMPLES as { id, doc } (id)}
				{const full = $derived(newDoc(doc))}
				<li>
					<button type="button" class="open" onclick={() => start(full, true)}>
						<span class="frame"><ChartMini doc={full} width={200} height={112} /></span>
						<b>{TYPES[full.type].name()}</b>
						<small>{full.title}</small>
					</button>
				</li>
			{/each}
		</ul>
	{/if}
</dialog>

<style>
	.shelf {
		margin: auto;
		width: min(60rem, calc(100vw - 1.5rem));
		max-height: calc(100dvh - 1.5rem);
		overflow-y: auto;
		overscroll-behavior: contain;
		border: 1px solid var(--line);
		border-radius: 1.25rem;
		background: var(--bg);
		padding: 0 1.25rem 1.25rem;
		color: var(--ink);
	}
	.shelf::backdrop {
		background: rgb(2 10 24 / 0.6);
		backdrop-filter: blur(3px);
	}
	header {
		position: sticky;
		top: 0;
		z-index: 2;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		margin: 0 -1.25rem 0.75rem;
		border-bottom: 1px solid var(--line);
		background: var(--bg);
		padding: 0.9rem 1.25rem;
	}
	h2 {
		font-size: 1.05rem;
		font-weight: 700;
	}
	ul + h2,
	.none + h2 {
		margin: 1.75rem 0 0.75rem;
	}
	header p,
	.none {
		font-size: 0.8125rem;
		color: var(--muted);
	}
	.none {
		margin-top: 0.75rem;
	}
	ul {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(10.5rem, 46%), 1fr));
		gap: 0.85rem;
	}
	li {
		position: relative;
		min-width: 0;
	}
	.open {
		display: block;
		width: 100%;
		height: 100%;
		border: 1px solid var(--line);
		border-radius: 0.9rem;
		background: var(--card);
		padding: 0.4rem 0.4rem 0.65rem;
		text-align: left;
		transition:
			border-color 150ms ease,
			transform 150ms ease;
	}
	.open:hover {
		border-color: var(--accent);
		transform: translateY(-2px);
	}
	.is-open {
		border-color: var(--accent);
		box-shadow: 0 0 0 1px var(--accent);
	}
	.frame {
		display: grid;
		place-items: center;
		overflow: hidden;
		aspect-ratio: 200 / 112;
		border-radius: 0.6rem;
		background: #06142a;
		color: #9be7ff;
	}
	.is-new .frame {
		border: 1px dashed var(--accent);
		background: var(--accent-soft);
		color: var(--accent);
	}
	.open b {
		display: -webkit-box;
		overflow: hidden;
		margin: 0.5rem 0.3rem 0;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		font-size: 0.875rem;
		line-height: 1.35;
	}
	.open small {
		display: block;
		overflow: hidden;
		margin: 0.15rem 0.3rem 0;
		text-overflow: ellipsis;
		font-size: 0.75rem;
		white-space: nowrap;
		color: var(--muted);
	}
	.extras {
		position: absolute;
		top: 0.7rem;
		right: 0.7rem;
		display: flex;
		gap: 0.3rem;
	}
	.quiet {
		position: relative;
		display: grid;
		width: 2.25rem;
		height: 2.25rem;
		place-items: center;
		border-radius: 0.65rem;
		color: var(--muted);
	}
	.quiet::after {
		content: '';
		position: absolute;
		inset: -0.25rem -0.15rem;
	}
	.quiet:hover {
		background: var(--accent-soft);
		color: var(--accent);
	}
	.extras .quiet {
		background: rgb(9 27 54 / 0.85);
		color: #c9dceb;
	}
	.extras .quiet:hover {
		color: #2ec5ff;
	}
	@media (hover: hover) {
		.extras {
			opacity: 0;
			transition: opacity 150ms ease;
		}
		li:hover .extras,
		li:focus-within .extras {
			opacity: 1;
		}
	}
	@media (prefers-reduced-motion: no-preference) {
		.shelf[open] {
			animation: shelf-in 200ms ease-out;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.open:hover {
			transform: none;
		}
	}
	@keyframes shelf-in {
		from {
			opacity: 0;
			transform: translateY(12px) scale(0.985);
		}
	}
</style>
