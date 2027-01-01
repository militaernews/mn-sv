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
	class="shelf m-auto w-[min(60rem,calc(100vw_-_1.5rem))] max-h-[calc(100dvh_-_1.5rem)] overflow-y-auto overscroll-contain rounded-[1.25rem] border border-line bg-page px-5 pb-5 text-ink backdrop:bg-[rgb(2_10_24/0.6)] backdrop:backdrop-blur-[3px] motion-safe:open:animate-[shelf-in_200ms_ease-out]"
	closedby="any"
	aria-labelledby="shelf-title"
	onclose={() => (open = false)}
>
	<header
		class="sticky top-0 z-[2] -mx-5 mb-3 flex items-center justify-between gap-4 border-b border-line bg-page px-5 py-[0.9rem]"
	>
		<div>
			<h2 id="shelf-title" class="text-[1.05rem] font-bold">{m.chMine()}</h2>
			<p class="text-[0.8125rem] text-muted">{m.chMineHint()}</p>
		</div>
		<button
			type="button"
			class="quiet relative grid size-9 place-items-center rounded-[0.65rem] text-muted after:absolute after:inset-x-[-0.15rem] after:inset-y-[-0.25rem] after:content-[''] hover:bg-accent-soft hover:text-accent"
			aria-label={m.uiClose()}
			onclick={() => (open = false)}
		>
			<IconX class="size-5" aria-hidden="true" />
		</button>
	</header>

	{#if open}
		<ul class="grid grid-cols-[repeat(auto-fill,minmax(min(10.5rem,46%),1fr))] gap-[0.85rem]">
			<li class="group relative min-w-0">
				<button
					type="button"
					class="open is-new block h-full w-full rounded-[0.9rem] border border-line bg-card px-[0.4rem] pt-[0.4rem] pb-[0.65rem] text-left transition-[border-color,transform,translate,scale] duration-150 hover:border-accent hover:-translate-y-0.5 motion-reduce:hover:translate-y-0"
					onclick={() => start(newDoc({ format: usualFormat() }))}
				>
					<span
						class="frame grid aspect-[200/112] place-items-center overflow-hidden rounded-[0.6rem] border border-dashed border-accent bg-accent-soft text-accent"
						><IconPlus class="size-7" aria-hidden="true" /></span
					>
					<b class="mx-[0.3rem] mt-2 line-clamp-2 text-sm leading-[1.35]">{m.chBlank()}</b>
				</button>
			</li>
			{#each charts.list as entry (entry.id)}
				<li class="group relative min-w-0">
					<button
						type="button"
						class={[
							'open block h-full w-full rounded-[0.9rem] border bg-card px-[0.4rem] pt-[0.4rem] pb-[0.65rem] text-left transition-[border-color,transform,translate,scale] duration-150 hover:border-accent hover:-translate-y-0.5 motion-reduce:hover:translate-y-0',
							entry.id === charts.openId
								? 'is-open border-accent shadow-[0_0_0_1px_var(--accent)]'
								: 'border-line'
						]}
						onclick={() => pick(entry.id)}
					>
						<span
							class="frame grid aspect-[200/112] place-items-center overflow-hidden rounded-[0.6rem] bg-[#06142a] text-[#9be7ff]"
							><ChartMini doc={entry.doc} width={200} height={112} /></span
						>
						<b class="mx-[0.3rem] mt-2 line-clamp-2 text-sm leading-[1.35]">{nameOf(entry.doc)}</b>
						<small class="mx-[0.3rem] mt-[0.15rem] block truncate text-xs text-muted">
							{entry.id === charts.openId ? m.chOpenNow() : when.format(entry.at)}
						</small>
					</button>
					<div
						class="extras absolute top-[0.7rem] right-[0.7rem] flex gap-[0.3rem] transition-opacity duration-150 group-hover:opacity-100! group-focus-within:opacity-100! [@media(hover:hover)]:opacity-0"
					>
						<button
							type="button"
							class="quiet relative grid size-9 place-items-center rounded-[0.65rem] bg-[rgb(9_27_54/0.85)] text-[#c9dceb] after:absolute after:inset-x-[-0.15rem] after:inset-y-[-0.25rem] after:content-[''] hover:text-[#2ec5ff]"
							title={m.chDuplicate({ name: nameOf(entry.doc) })}
							aria-label={m.chDuplicate({ name: nameOf(entry.doc) })}
							onclick={() => start(entry.doc)}
						>
							<IconCopy class="size-4" aria-hidden="true" />
						</button>
						<button
							type="button"
							class="quiet relative grid size-9 place-items-center rounded-[0.65rem] bg-[rgb(9_27_54/0.85)] text-[#c9dceb] after:absolute after:inset-x-[-0.15rem] after:inset-y-[-0.25rem] after:content-[''] hover:text-[#2ec5ff]"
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
		{#if !charts.list.length}<p class="none mt-3 text-[0.8125rem] text-muted">
				{m.chMineEmpty()}
			</p>{/if}

		<h2 class="mt-7 mb-3 text-[1.05rem] font-bold">{m.chExamples()}</h2>
		<ul class="grid grid-cols-[repeat(auto-fill,minmax(min(10.5rem,46%),1fr))] gap-[0.85rem]">
			{#each EXAMPLES as { id, doc } (id)}
				{const full = $derived(newDoc(doc))}
				<li class="relative min-w-0">
					<button
						type="button"
						class="open block h-full w-full rounded-[0.9rem] border border-line bg-card px-[0.4rem] pt-[0.4rem] pb-[0.65rem] text-left transition-[border-color,transform,translate,scale] duration-150 hover:border-accent hover:-translate-y-0.5 motion-reduce:hover:translate-y-0"
						onclick={() => start(full, true)}
					>
						<span
							class="frame grid aspect-[200/112] place-items-center overflow-hidden rounded-[0.6rem] bg-[#06142a] text-[#9be7ff]"
							><ChartMini doc={full} width={200} height={112} /></span
						>
						<b class="mx-[0.3rem] mt-2 line-clamp-2 text-sm leading-[1.35]"
							>{TYPES[full.type].name()}</b
						>
						<small class="mx-[0.3rem] mt-[0.15rem] block truncate text-xs text-muted"
							>{full.title}</small
						>
					</button>
				</li>
			{/each}
		</ul>
	{/if}
</dialog>

<style>
	@keyframes -global-shelf-in {
		from {
			opacity: 0;
			transform: translateY(12px) scale(0.985);
		}
	}
</style>
