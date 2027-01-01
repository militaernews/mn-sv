<script lang="ts">
	/** The start: choose, drop or paste a photo or video. */
	import { onMount } from 'svelte';
	import IconPaste from '~icons/lucide/clipboard-paste';
	import IconUpload from '~icons/lucide/image-up';
	import IconLock from '~icons/lucide/lock';
	import { m } from '#lib/paraglide/messages.js';
	import { modKey } from '#lib/shortcuts.svelte.js';
	import { toasts } from '#lib/toast.svelte.js';
	import { desk } from '../desk.svelte.js';
	import Fingerprint from './Fingerprint.svelte';

	/** Something is being dragged over the page. */
	let { over }: { over: boolean } = $props();

	let file = $state<HTMLInputElement>();
	/** Not every browser lets a page read a picture from the clipboard. */
	let canPaste = $state(false);
	let keys = $state('');
	onMount(() => {
		canPaste = typeof navigator.clipboard?.read === 'function';
		keys = modKey();
	});

	async function paste() {
		try {
			for (const item of await navigator.clipboard.read()) {
				const type = item.types.find((name) => name.startsWith('image/'));
				if (type) return desk.open(await item.getType(type), m.vizPasted());
			}
			toasts.show(m.vizPasteNone(), { tone: 'info' });
		} catch {
			toasts.show(m.vizPasteBlocked({ keys: `${keys} + V` }), { tone: 'error' });
		}
	}
</script>

<section
	class={[
		'zone grid items-center gap-x-10 gap-y-5 rounded-[1.4rem] border-2 border-dashed bg-card p-5 transition-[border-color,background-color,transform,translate,scale] duration-[180ms] motion-reduce:transition-none min-[40rem]:grid-cols-[auto_minmax(0,1fr)] min-[40rem]:px-9 min-[40rem]:py-8 max-[40rem]:grid-cols-[auto_minmax(0,1fr)] max-[40rem]:items-start max-[40rem]:gap-4 max-[40rem]:border max-[40rem]:border-solid',
		over
			? 'over scale-[1.01] border-accent bg-[color-mix(in_srgb,var(--accent-soft)_60%,var(--card))] motion-reduce:scale-100'
			: 'border-[color-mix(in_srgb,var(--accent)_45%,var(--line))]'
	]}
	aria-labelledby="viz-drop"
>
	<div class="art w-[6.5rem] min-[40rem]:w-[10.5rem] max-[40rem]:w-[4.5rem]">
		<Fingerprint busy={over} label={m.vizFingerprint()} />
	</div>
	<div class="say max-[40rem]:contents">
		<h2
			id="viz-drop"
			class="text-[1.3rem] leading-[1.25] font-extrabold text-balance text-strong min-[40rem]:text-[1.6rem] max-[40rem]:self-center"
		>
			{#if over}
				{m.vizDropHere()}
			{:else}
				<span class="mouse [@media(hover:none)]:hidden">{m.vizDrop()}</span>
				<span class="finger hidden [@media(hover:none)]:inline">{m.vizDropTouch()}</span>
			{/if}
		</h2>
		<div
			class="acts mt-[0.9rem] flex flex-wrap gap-[0.6rem] max-[40rem]:col-span-full max-[40rem]:mt-0"
		>
			<button
				type="button"
				class="main inline-flex min-h-12 items-center justify-center gap-[0.55rem] rounded-full border border-accent bg-accent px-5 font-bold text-accent-ink transition-[border-color,background-color,transform,translate,scale] duration-150 hover:border-accent hover:bg-[color-mix(in_srgb,var(--accent)_88%,var(--strong))] active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100 max-[40rem]:flex-1 max-[40rem]:whitespace-nowrap"
				onclick={() => file?.click()}
			>
				<IconUpload class="size-5" aria-hidden="true" />
				{m.vizChoose()}
			</button>
			{#if canPaste}
				<button
					type="button"
					class="inline-flex min-h-12 items-center justify-center gap-[0.55rem] rounded-full border border-line bg-card px-5 font-bold text-strong transition-[border-color,background-color,transform,translate,scale] duration-150 hover:border-accent active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100 max-[40rem]:flex-1 max-[40rem]:whitespace-nowrap"
					onclick={paste}
				>
					<IconPaste class="size-5" aria-hidden="true" />
					{m.vizPaste()}
					<kbd
						class="kbd kbd-xs h-auto min-h-0 rounded-[0.4rem] border border-line bg-page-2 px-[0.4rem] py-[0.05rem] font-[inherit] text-[0.72rem] text-muted [@media(hover:none)]:hidden"
						aria-hidden="true">{keys} V</kbd
					>
				</button>
			{/if}
		</div>
		<p
			class="mt-[0.9rem] flex items-center gap-[0.45rem] text-sm text-muted [&_svg]:flex-none max-[40rem]:col-span-full max-[40rem]:mt-0"
		>
			<IconLock class="size-4" aria-hidden="true" />
			{m.vizPrivacy()}
		</p>
	</div>
	<input
		bind:this={file}
		type="file"
		accept="image/*,video/*"
		hidden
		onchange={(event) => {
			const [chosen] = event.currentTarget.files ?? [];
			if (chosen) desk.open(chosen, chosen.name);
		}}
	/>
</section>
