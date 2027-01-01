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

<section
	class="grid grid-cols-[minmax(0,1fr)] overflow-clip rounded-[1.25rem] border border-line bg-card min-[62rem]:grid-cols-[minmax(0,1.65fr)_minmax(17rem,1fr)]"
	aria-labelledby="quick-title"
>
	<form
		class="grid grid-cols-[minmax(0,1fr)] content-start gap-[0.9rem] p-[1.15rem] min-[40rem]:px-6 min-[40rem]:py-[1.4rem]"
		onsubmit={submit}
	>
		<div>
			<h2 id="quick-title" class="text-[1.15rem] font-extrabold text-strong">
				{m.socmedSearchTitle()}
			</h2>
			<p class="text-[0.875rem] leading-[1.5] text-muted">{m.socmedSearchText()}</p>
		</div>

		<div
			class="flex min-h-14 items-center gap-[0.6rem] rounded-2xl border-[1.5px] border-line bg-page-2 py-[0.3rem] pr-[0.35rem] pl-[0.95rem] transition-[border-color,box-shadow] duration-150 ease-[ease] focus-within:border-accent focus-within:shadow-[0_0_0_4px_var(--ring)] motion-reduce:transition-none"
		>
			<IconSearch class="size-5 shrink-0 text-accent max-[26rem]:hidden" aria-hidden="true" />
			<input
				class="min-w-0 flex-1 self-stretch appearance-none bg-transparent text-[1.05rem] font-semibold text-ellipsis text-strong outline-none placeholder:font-medium placeholder:text-muted placeholder:opacity-100 [&::-webkit-search-cancel-button]:hidden"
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
				<button
					type="button"
					class="grid size-11 flex-none place-items-center rounded-[0.7rem] text-muted hover:text-strong"
					aria-label={m.searchClear()}
					onclick={() => tryOut('')}
				>
					<IconX class="size-4" aria-hidden="true" />
				</button>
			{/if}
			<button
				type="submit"
				class="inline-flex min-h-[2.85rem] flex-none items-center gap-[0.35rem] rounded-xl bg-accent px-4 text-[0.95rem] font-bold text-accent-ink transition-[filter,transform] duration-150 ease-[ease] hover:brightness-[1.08] active:[transform:scale(0.97)] max-[26rem]:px-[0.85rem] motion-reduce:transition-none motion-reduce:active:[transform:none]"
			>
				{m.socmedSearch()}
				<IconArrow class="size-4 max-[26rem]:hidden" aria-hidden="true" />
				<span class="sr-only">({m.socmedNewTab()})</span>
			</button>
		</div>

		<div class="flex min-h-9 flex-wrap items-center gap-[0.4rem] text-[0.8rem] text-muted">
			{#if readings.length}
				<span>{m.socmedReadAs()}</span>
				{#each readings as kind (kind)}
					<button
						type="button"
						class="relative inline-flex min-h-[2.1rem] items-center gap-[0.3rem] rounded-full bg-accent-soft pr-[0.6rem] pl-3 font-bold text-accent after:absolute after:inset-[-0.35rem_0] after:content-[''] hover:[background-color:color-mix(in_srgb,var(--accent)_22%,transparent)]"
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
					<button
						type="button"
						class="relative inline-flex min-h-[2.1rem] items-center gap-[0.3rem] rounded-full bg-accent-soft pr-[0.6rem] pl-3 font-bold text-accent after:absolute after:inset-[-0.35rem_0] after:content-[''] hover:[background-color:color-mix(in_srgb,var(--accent)_22%,transparent)]"
						onclick={() => tryOut(example)}>{example}</button
					>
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
			<summary
				class="inline-flex min-h-11 cursor-pointer items-center gap-[0.45rem] text-[0.875rem] font-bold text-accent"
			>
				<IconTune class="size-4" aria-hidden="true" />
				{m.socmedRefine()}
				{#if refined}<span
						class="rounded-full bg-accent px-[0.45rem] text-[0.72rem] text-accent-ink"
						>{refined}</span
					>{/if}
			</summary>
			<div class="grid grid-cols-2 gap-3 pt-[0.35rem] min-[40rem]:grid-cols-4">
				<label
					class="col-span-full flex min-h-11 min-w-0 cursor-pointer items-center gap-[0.6rem] text-[0.9rem] font-bold text-strong"
				>
					<input type="checkbox" class="checkbox checkbox-primary" bind:checked={refine.exact} />
					{m.socmedRefineExact()}
				</label>
				<label class="grid min-w-0 gap-[0.3rem] text-[0.8rem] font-bold text-strong">
					{m.socmedRefineWithout()}
					<input
						class="h-11 w-full min-w-0 rounded-xl border border-line bg-page-2 px-3 text-[1rem] font-medium text-strong focus-visible:border-accent focus-visible:shadow-[0_0_0_4px_var(--ring)] focus-visible:outline-none"
						type="text"
						bind:value={refine.without}
						autocomplete="off"
						autocapitalize="off"
						spellcheck="false"
					/>
				</label>
				<label class="grid min-w-0 gap-[0.3rem] text-[0.8rem] font-bold text-strong">
					{m.socmedRefineType()}
					<select
						class="h-11 w-full min-w-0 rounded-xl border border-line bg-page-2 px-3 text-[1rem] font-medium text-strong focus-visible:border-accent focus-visible:shadow-[0_0_0_4px_var(--ring)] focus-visible:outline-none"
						bind:value={refine.filetype}
					>
						<option value="">{m.socmedRefineAny()}</option>
						{#each FILES as type (type)}<option value={type}>{type.toUpperCase()}</option>{/each}
					</select>
				</label>
				<label class="grid min-w-0 gap-[0.3rem] text-[0.8rem] font-bold text-strong">
					{m.socmedRefineAfter()}
					<input
						class="h-11 w-full min-w-0 rounded-xl border border-line bg-page-2 px-3 text-[1rem] font-medium text-strong focus-visible:border-accent focus-visible:shadow-[0_0_0_4px_var(--ring)] focus-visible:outline-none"
						type="date"
						bind:value={refine.after}
						max={refine.before || undefined}
					/>
				</label>
				<label class="grid min-w-0 gap-[0.3rem] text-[0.8rem] font-bold text-strong">
					{m.socmedRefineBefore()}
					<input
						class="h-11 w-full min-w-0 rounded-xl border border-line bg-page-2 px-3 text-[1rem] font-medium text-strong focus-visible:border-accent focus-visible:shadow-[0_0_0_4px_var(--ring)] focus-visible:outline-none"
						type="date"
						bind:value={refine.before}
						min={refine.after || undefined}
					/>
				</label>
			</div>
		</details>
	</form>

	<div
		class={[
			'grid content-start gap-[0.85rem] border-t border-line [background-color:color-mix(in_srgb,var(--accent-soft)_35%,transparent)] p-[1.15rem] min-[40rem]:px-6 min-[40rem]:py-[1.4rem] min-[62rem]:border-t-0 min-[62rem]:border-l min-[62rem]:border-line',
			waiting && 'max-[61.99rem]:hidden [&_dl]:opacity-75'
		]}
	>
		<h3 class="text-[0.8rem] font-bold text-muted">
			{waiting ? m.socmedPreviewExample() : m.socmedPreview()}
		</h3>
		<p
			class={[
				'flex flex-wrap items-center gap-[0.35rem] [font-family:ui-monospace,monospace] text-[0.85rem] leading-[1.5]',
				waiting && 'opacity-75'
			]}
			translate="no"
		>
			<span class="text-muted">google.com</span>
			{#each tokens as token, index (index)}
				<span
					class={[
						'max-w-full rounded-lg border bg-card px-2 py-[0.15rem] font-bold [overflow-wrap:anywhere] motion-safe:animate-[piece-in_200ms_cubic-bezier(0.22,1,0.36,1)]',
						token.operator
							? '[border-color:color-mix(in_srgb,var(--accent)_45%,var(--line))] text-accent'
							: 'border-line text-strong'
					]}>{token.text}</span
				>
			{/each}
		</p>
		{#if operators.length}<OperatorList ids={operators} />{/if}
		{#if !waiting}
			<div class="flex flex-wrap gap-2">
				<button
					type="button"
					class="inline-flex min-h-11 items-center gap-[0.4rem] rounded-full border border-line bg-card px-4 text-[0.85rem] font-bold text-strong transition-[border-color,color] duration-150 ease-[ease] hover:border-accent hover:text-accent motion-reduce:transition-none"
					onclick={() => copyText(url, m.docsLinkCopied(), m.toastCopyFailed())}
				>
					<IconCopy class="size-4" aria-hidden="true" />{m.socmedCopyUrl()}
				</button>
				{#if own}
					<a
						class="inline-flex min-h-11 items-center gap-[0.4rem] rounded-full border border-line bg-card px-4 text-[0.85rem] font-bold text-strong transition-[border-color,color] duration-150 ease-[ease] hover:border-accent hover:text-accent motion-reduce:transition-none"
						href={own}
						target="_blank"
						rel="noopener noreferrer"
						onclick={() => note(own)}
					>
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
	@keyframes -global-piece-in {
		from {
			opacity: 0;
			transform: translateY(5px) scale(0.96);
		}
	}
</style>
