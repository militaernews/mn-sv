<script lang="ts">
	/** One prepared search as a line of a list: what it finds, the address it opens and what
	 *  it still needs. Its fields, search words and full address unfold below. */
	import { onMount, tick } from 'svelte';
	import IconCheck from '~icons/lucide/check';
	import IconChevron from '~icons/lucide/chevron-down';
	import IconCopy from '~icons/lucide/copy';
	import IconExternal from '~icons/lucide/arrow-up-right';
	import IconInfo from '~icons/lucide/info';
	import IconPencil from '~icons/lucide/pencil-line';
	import IconStar from '~icons/lucide/star';
	import IconUnlock from '~icons/lucide/lock-open';
	import IconUnplug from '~icons/lucide/unplug';
	import { localeState } from '#lib/locale.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import { copyText } from '#lib/toast.svelte.js';
	import Address from './Address.svelte';
	import FactFields from './FactFields.svelte';
	import OperatorList from './OperatorList.svelte';
	import PageIcon from './PageIcon.svelte';
	import { addressParts } from './address.js';
	import { fieldKind, kindsOf, missingKinds, toolValues } from './facts.js';
	import { known, noteOpened, searchLog, toolMemory } from './memory.svelte.js';
	import { operatorsIn } from './operators.js';
	import { buildToolUrl, toolAnchor, toolContext, type ToolHit } from './search.js';
	import { toolState } from './state.js';
	import { FACT_LABEL, gapName, stateText } from './wording.js';

	interface Props {
		hit: ToolHit;
		/** Says which page the search belongs to, for lists across pages. */
		context?: boolean;
		/** Carries the anchor that links point at. Once per page. */
		anchored?: boolean;
	}
	let { hit, context = false, anchored = false }: Props = $props();

	const uid = $props.id();
	const tool = $derived(hit.tool);
	const names = $derived(
		Object.fromEntries(
			(tool.fields ?? []).map((field) => {
				const kind = fieldKind(field);
				return [field.name, kind ? gapName(kind) : field.placeholder];
			})
		)
	);
	const values = $derived(toolValues(tool, known.facts));
	const missing = $derived(missingKinds(tool, known.facts));
	const url = $derived(missing.length ? '' : buildToolUrl(tool, values));
	const parts = $derived(addressParts(tool, values, names));
	const operators = $derived(operatorsIn(tool.url ?? ''));
	const service = $derived(toolState(tool));
	const gone = $derived(service.state === 'gone');
	const note = $derived(stateText(service, localeState.value));
	const opened = $derived(url !== '' && searchLog.has(url));
	const starred = $derived(toolMemory.starred.includes(hit.id));
	const anchor = $derived(toolAnchor(hit.sectionIndex, hit.toolIndex));
	const needs = $derived(
		m.socmedNeeds({ facts: missing.map((kind) => FACT_LABEL[kind]()).join(', ') })
	);

	let open = $state(false);
	let row = $state<HTMLElement>();

	onMount(() => {
		// A link to this search shows it unfolded.
		if (anchored && window.location.hash === `#${anchor}`) open = true;
	});

	async function fill() {
		open = true;
		await tick();
		row?.querySelector<HTMLInputElement>(`[data-fact="${missing[0]}"]`)?.focus();
	}
</script>

<li
	bind:this={row}
	id={anchored ? anchor : undefined}
	class={['row', url && !gone && 'is-ready', gone && 'is-gone', opened && 'is-opened']}
>
	<span class="mark">
		{#if gone}<IconUnplug class="size-4" aria-hidden="true" />
		{:else if opened}<IconCheck class="size-4" aria-label={m.socmedOpened()} role="img" />
		{:else if context}<PageIcon page={hit.page} class="size-4" />
		{:else}<i></i>{/if}
	</span>
	<div class="text">
		{#if context}<p class="context">{toolContext(hit)}</p>{/if}
		<h3>
			{#if tool.url}
				<button
					type="button"
					aria-expanded={open}
					aria-controls="{uid}-more"
					onclick={() => (open = !open)}
				>
					<span lang="en">{tool.label}</span>
					<IconChevron class={['chevron size-4', open && 'is-turned']} aria-hidden="true" />
				</button>
			{:else}
				<!-- A script that no longer works has nothing to unfold. -->
				<span lang="en">{tool.label}</span>
			{/if}
		</h3>
		{#if gone}
			<p class="note">{note}</p>
		{:else}
			<Address {parts} />
		{/if}
	</div>
	{#if !gone}
		{#if url}
			<a
				class="go"
				href={url}
				target="_blank"
				rel="noopener noreferrer"
				aria-label="{m.socmedOpenNamed({ label: tool.label })} ({m.socmedNewTab()})"
				onclick={() => noteOpened(hit, url)}
				onauxclick={(event) => event.button === 1 && noteOpened(hit, url)}
			>
				<IconExternal class="size-5" aria-hidden="true" />
			</a>
		{:else}
			<button type="button" class="wait" aria-label={needs} title={needs} onclick={fill}>
				<IconPencil class="size-4" aria-hidden="true" />
			</button>
		{/if}
	{/if}

	<div class="more" id="{uid}-more" hidden={!open}>
		{#if open}
			{#if !gone && tool.fields?.length}
				<FactFields kinds={kindsOf([tool]).map(({ kind }) => ({ kind }))} hints />
			{/if}
			{#if !gone && note}
				<p class="account"><IconInfo class="size-4 shrink-0" aria-hidden="true" />{note}</p>
			{/if}
			{#if !gone && tool.url?.startsWith('http:')}
				<p class="account">
					<IconUnlock class="size-4 shrink-0" aria-hidden="true" />{m.socmedPlainHttp()}
				</p>
			{/if}
			{#if operators.length}
				<div>
					<h4>{m.socmedWordsDo()}</h4>
					<OperatorList ids={operators} />
				</div>
			{/if}
			<div>
				<h4>{m.socmedAddress()}</h4>
				<p class="whole" translate="no">
					{#if url}{url}{:else}<Address {parts} full />{/if}
				</p>
			</div>
			<div class="actions">
				<button
					type="button"
					disabled={!url}
					onclick={() => copyText(url, m.docsLinkCopied(), m.toastCopyFailed())}
				>
					<IconCopy class="size-4" aria-hidden="true" />{m.socmedCopyUrl()}
				</button>
				{#if !gone}
					<button
						type="button"
						aria-pressed={starred}
						class={[starred && 'is-starred']}
						onclick={() => toolMemory.star(hit.id)}
					>
						<IconStar class="size-4" aria-hidden="true" />
						{starred ? m.toolsFavoriteRemove() : m.toolsFavoriteAdd()}
					</button>
				{/if}
			</div>
		{/if}
	</div>
</li>

<style>
	.row {
		position: relative;
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto;
		align-items: center;
		gap: 0 0.85rem;
		padding: 0.7rem 0.85rem;
		scroll-margin-top: calc(var(--site-header) + 1rem);
		transition: background-color 150ms ease;
	}
	.row:hover {
		background: color-mix(in srgb, var(--accent-soft) 45%, transparent);
	}
	.row:target {
		box-shadow: inset 3px 0 0 var(--accent);
	}
	.mark {
		display: grid;
		width: 2rem;
		height: 2rem;
		place-items: center;
		border-radius: 999px;
		background: var(--bg-2);
		color: var(--muted);
		transition:
			background-color 200ms ease,
			color 200ms ease;
	}
	.mark i {
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 999px;
		border: 2px solid currentColor;
		opacity: 0.6;
		transition:
			opacity 200ms ease,
			transform 200ms ease;
	}
	.is-ready .mark {
		background: var(--accent-soft);
		color: var(--accent);
	}
	.is-ready .mark i {
		background: currentColor;
		opacity: 1;
		transform: scale(1.15);
	}
	.is-opened .mark {
		background: var(--accent);
		color: var(--accent-ink);
	}
	.text {
		position: relative;
		min-width: 0;
	}
	.context {
		font-size: 0.7rem;
		font-weight: 700;
		letter-spacing: 0.02em;
		color: var(--accent);
	}
	h3 {
		font-size: 0.95rem;
		line-height: 1.35;
		font-weight: 700;
		color: var(--strong);
	}
	h3 button {
		display: inline-flex;
		align-items: center;
		gap: 0.3rem;
		text-align: start;
	}
	/* The whole text unfolds the details, not just the words of the heading. */
	h3 button::after {
		content: '';
		position: absolute;
		inset: -0.7rem -0.4rem;
		border-radius: 0.6rem;
	}
	h3 button:focus-visible {
		outline: none;
	}
	h3 button:focus-visible::after {
		outline: 2px solid var(--accent);
		outline-offset: -4px;
	}
	.row :global(.chevron) {
		flex: none;
		color: var(--muted);
		transition: transform 180ms ease;
	}
	.row :global(.chevron.is-turned) {
		transform: rotate(180deg);
	}
	.note {
		font-size: 0.82rem;
		line-height: 1.45;
		color: var(--muted);
	}
	.is-gone h3 {
		font-weight: 600;
		color: var(--muted);
	}
	.go,
	.wait {
		position: relative;
		display: grid;
		width: 2.75rem;
		height: 2.75rem;
		place-items: center;
		border-radius: 999px;
		transition:
			transform 150ms ease,
			background-color 150ms ease,
			color 150ms ease;
	}
	.go {
		background: var(--accent);
		color: var(--accent-ink);
	}
	.go:hover {
		transform: translate(1px, -1px) scale(1.05);
	}
	.is-opened .go {
		background: var(--accent-soft);
		color: var(--accent);
	}
	.wait {
		border: 1px dashed var(--line);
		color: var(--muted);
	}
	.wait:hover {
		border-color: var(--accent);
		color: var(--accent);
	}
	.go:active,
	.wait:active {
		transform: scale(0.94);
	}
	.more {
		display: grid;
		grid-column: 1 / -1;
		gap: 1rem;
		margin-top: 0.85rem;
		border-top: 1px dashed var(--line);
		padding: 0.9rem 0 0.3rem;
	}
	.more[hidden] {
		display: none;
	}
	h4 {
		margin-bottom: 0.4rem;
		font-size: 0.75rem;
		font-weight: 700;
		color: var(--muted);
	}
	.account {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		font-size: 0.82rem;
		color: var(--muted);
	}
	.whole {
		border-radius: 0.6rem;
		background: var(--code, var(--bg-2));
		padding: 0.55rem 0.7rem;
		font-family: ui-monospace, monospace;
		font-size: 0.75rem;
		line-height: 1.55;
		overflow-wrap: anywhere;
		color: var(--ink);
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}
	.actions button {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.45rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		padding-inline: 1rem;
		font-size: 0.85rem;
		font-weight: 700;
		color: var(--strong);
		transition:
			border-color 150ms ease,
			color 150ms ease,
			transform 150ms ease;
	}
	.actions button:not(:disabled):hover {
		border-color: var(--accent);
		color: var(--accent);
	}
	.actions button:not(:disabled):active {
		transform: scale(0.97);
	}
	.actions button:disabled {
		opacity: 0.5;
	}
	.is-starred {
		border-color: var(--accent);
		color: var(--accent);
	}
	.is-starred :global(svg) {
		fill: currentColor;
	}
	@media (min-width: 48rem) {
		.more {
			margin-left: 2.85rem;
			padding-right: 0.5rem;
		}
	}
	@media (prefers-reduced-motion: no-preference) {
		.go {
			animation: go-in 200ms cubic-bezier(0.22, 1, 0.36, 1);
		}
		.more {
			animation: more-in 180ms ease-out;
		}
	}
	@keyframes go-in {
		from {
			opacity: 0;
			transform: scale(0.7);
		}
	}
	@keyframes more-in {
		from {
			opacity: 0;
			transform: translateY(-6px);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.row,
		.mark,
		.mark i,
		.go,
		.wait,
		.actions button,
		.row :global(.chevron) {
			transition: none;
		}
		.go:hover,
		.go:active,
		.wait:active,
		.actions button:not(:disabled):active {
			transform: none;
		}
	}
</style>
