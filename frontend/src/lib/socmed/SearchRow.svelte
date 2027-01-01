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
	class={[
		'relative grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-[0.85rem] px-[0.85rem] py-[0.7rem] scroll-mt-[calc(var(--site-header)_+_1rem)] transition-[background-color] duration-150 ease-[ease] hover:[background-color:color-mix(in_srgb,var(--accent-soft)_45%,transparent)] target:shadow-[inset_3px_0_0_var(--accent)] motion-reduce:transition-none',
		url && !gone && 'is-ready',
		gone && 'is-gone',
		opened && 'is-opened'
	]}
>
	<span
		class={[
			'grid size-8 place-items-center rounded-full transition-[background-color,color] duration-200 ease-[ease] motion-reduce:transition-none',
			opened
				? 'bg-accent text-accent-ink'
				: url && !gone
					? 'bg-accent-soft text-accent'
					: 'bg-page-2 text-muted'
		]}
	>
		{#if gone}<IconUnplug class="size-4" aria-hidden="true" />
		{:else if opened}<IconCheck class="size-4" aria-label={m.socmedOpened()} role="img" />
		{:else if context}<PageIcon page={hit.page} class="size-4" />
		{:else}<i
				class={[
					'size-2 rounded-full border-2 border-current transition-[opacity,transform] duration-200 ease-[ease] motion-reduce:transition-none',
					url && !gone ? 'bg-current opacity-100 [transform:scale(1.15)]' : 'opacity-60'
				]}
			></i>{/if}
	</span>
	<div class="relative min-w-0">
		{#if context}<p class="text-[0.7rem] font-bold tracking-[0.02em] text-accent">
				{toolContext(hit)}
			</p>{/if}
		<h3
			class={[
				'text-[0.95rem] leading-[1.35]',
				gone ? 'font-semibold text-muted' : 'font-bold text-strong'
			]}
		>
			{#if tool.url}
				<button
					type="button"
					class="inline-flex items-center gap-[0.3rem] text-start after:absolute after:inset-[-0.7rem_-0.4rem] after:rounded-[0.6rem] after:content-[''] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-[-4px] focus-visible:after:outline-accent"
					aria-expanded={open}
					aria-controls="{uid}-more"
					onclick={() => (open = !open)}
				>
					<span lang="en">{tool.label}</span>
					<IconChevron
						class={[
							'size-4 flex-none text-muted transition-[transform] duration-[180ms] ease-[ease] motion-reduce:transition-none',
							open && '[transform:rotate(180deg)]'
						]}
						aria-hidden="true"
					/>
				</button>
			{:else}
				<!-- A script that no longer works has nothing to unfold. -->
				<span lang="en">{tool.label}</span>
			{/if}
		</h3>
		{#if gone}
			<p class="text-[0.82rem] leading-[1.45] text-muted">{note}</p>
		{:else}
			<Address {parts} />
		{/if}
	</div>
	{#if !gone}
		{#if url}
			<a
				class={[
					'relative grid size-11 place-items-center rounded-full transition-[transform,background-color,color] duration-150 ease-[ease] hover:[transform:translate(1px,-1px)_scale(1.05)] active:[transform:scale(0.94)] motion-safe:animate-[go-in_200ms_cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none motion-reduce:hover:[transform:none] motion-reduce:active:[transform:none]',
					opened ? 'bg-accent-soft text-accent' : 'bg-accent text-accent-ink'
				]}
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
			<button
				type="button"
				class="relative grid size-11 place-items-center rounded-full border border-dashed border-line text-muted transition-[transform,background-color,color] duration-150 ease-[ease] hover:border-accent hover:text-accent active:[transform:scale(0.94)] motion-reduce:transition-none motion-reduce:active:[transform:none]"
				aria-label={needs}
				title={needs}
				onclick={fill}
			>
				<IconPencil class="size-4" aria-hidden="true" />
			</button>
		{/if}
	{/if}

	<div
		class="[&[hidden]]:hidden col-span-full mt-[0.85rem] grid gap-4 border-t border-dashed border-line pt-[0.9rem] pb-[0.3rem] md:ml-[2.85rem] md:pr-2 motion-safe:animate-[more-in_180ms_ease-out]"
		id="{uid}-more"
		hidden={!open}
	>
		{#if open}
			{#if !gone && tool.fields?.length}
				<FactFields kinds={kindsOf([tool]).map(({ kind }) => ({ kind }))} hints />
			{/if}
			{#if !gone && note}
				<p class="flex items-center gap-2 text-[0.82rem] text-muted">
					<IconInfo class="size-4 shrink-0" aria-hidden="true" />{note}
				</p>
			{/if}
			{#if !gone && tool.url?.startsWith('http:')}
				<p class="flex items-center gap-2 text-[0.82rem] text-muted">
					<IconUnlock class="size-4 shrink-0" aria-hidden="true" />{m.socmedPlainHttp()}
				</p>
			{/if}
			{#if operators.length}
				<div>
					<h4 class="mb-[0.4rem] text-[0.75rem] font-bold text-muted">{m.socmedWordsDo()}</h4>
					<OperatorList ids={operators} />
				</div>
			{/if}
			<div>
				<h4 class="mb-[0.4rem] text-[0.75rem] font-bold text-muted">{m.socmedAddress()}</h4>
				<p
					class="rounded-[0.6rem] bg-code px-[0.7rem] py-[0.55rem] [font-family:ui-monospace,monospace] text-[0.75rem] leading-[1.55] [overflow-wrap:anywhere] text-ink"
					translate="no"
				>
					{#if url}{url}{:else}<Address {parts} full />{/if}
				</p>
			</div>
			<div class="flex flex-wrap gap-2">
				<button
					type="button"
					class="inline-flex min-h-11 items-center gap-[0.45rem] rounded-full border border-line px-4 text-[0.85rem] font-bold text-strong transition-[border-color,color,transform] duration-150 ease-[ease] enabled:hover:border-accent enabled:hover:text-accent enabled:active:[transform:scale(0.97)] disabled:opacity-50 motion-reduce:transition-none motion-reduce:enabled:active:[transform:none]"
					disabled={!url}
					onclick={() => copyText(url, m.docsLinkCopied(), m.toastCopyFailed())}
				>
					<IconCopy class="size-4" aria-hidden="true" />{m.socmedCopyUrl()}
				</button>
				{#if !gone}
					<button
						type="button"
						class={[
							'inline-flex min-h-11 items-center gap-[0.45rem] rounded-full border px-4 text-[0.85rem] font-bold transition-[border-color,color,transform] duration-150 ease-[ease] enabled:hover:border-accent enabled:hover:text-accent enabled:active:[transform:scale(0.97)] disabled:opacity-50 motion-reduce:transition-none motion-reduce:enabled:active:[transform:none]',
							starred ? 'border-accent text-accent [&_svg]:fill-current' : 'border-line text-strong'
						]}
						aria-pressed={starred}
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
	@keyframes -global-go-in {
		from {
			opacity: 0;
			transform: scale(0.7);
		}
	}
	@keyframes -global-more-in {
		from {
			opacity: 0;
			transform: translateY(-6px);
		}
	}
</style>
