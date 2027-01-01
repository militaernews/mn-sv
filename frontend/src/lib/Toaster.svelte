<script lang="ts">
	/** Shows the notices from toast.svelte.ts: one region for the whole site, above everything. */
	import { flip } from 'svelte/animate';
	import { fly } from 'svelte/transition';
	import IconCheck from '~icons/lucide/circle-check';
	import IconInfo from '~icons/lucide/info';
	import IconAlert from '~icons/lucide/triangle-alert';
	import IconX from '~icons/lucide/x';
	import { m } from './paraglide/messages.js';
	import { toasts, type Toast } from './toast.svelte.js';

	let region = $state<HTMLElement>();
	/** Read out by browsers without `ariaNotify`. */
	let spoken = $state('');
	let lastSpoken = 0;

	const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

	$effect(() => {
		const latest = toasts.items.at(-1);
		if (!region || !latest) return;
		// The popover puts notices above open dialogs; without support they are a fixed block.
		if ('showPopover' in region) {
			if (region.matches(':popover-open')) region.hidePopover();
			region.showPopover();
		}
		if (latest.id === lastSpoken) return;
		lastSpoken = latest.id;
		const page = document as Document & { ariaNotify?: (text: string) => void };
		if (page.ariaNotify) page.ariaNotify(latest.message);
		else spoken = latest.message;
	});

	function closeWhenEmpty() {
		if (toasts.items.length || !region || !('hidePopover' in region)) return;
		if (region.matches(':popover-open')) region.hidePopover();
	}

	function act(toast: Toast) {
		toasts.dismiss(toast.id);
		toast.action?.run();
	}

	const toneCls = (toast: Toast) =>
		toast.tone === 'ok'
			? '[--tone:var(--color-success)]'
			: toast.tone === 'error'
				? '[--tone:var(--color-error)]'
				: '[--tone:var(--accent)]';
	const iconCls = 'size-[1.15rem] shrink-0 text-[var(--tone)]';
</script>

<div class="sr-only" role="status" aria-live="polite">{spoken}</div>

<div
	bind:this={region}
	popover="manual"
	class="fixed inset-x-0 top-auto bottom-[calc(max(1rem,env(safe-area-inset-bottom))_+_var(--dock-height,0px))] z-[95] mx-auto my-0 w-fit max-w-[min(28rem,calc(100vw_-_2rem))] flex-col items-center gap-2 overflow-visible border-0 bg-transparent p-0 text-ink [&:popover-open]:flex [@supports_not_selector(:popover-open)]:flex"
	role="region"
	aria-label={m.toastRegion()}
>
	{#each toasts.items as toast (toast.id)}
		<div
			class={[
				'group relative flex items-center gap-[0.6rem] overflow-hidden rounded-[0.9rem] border border-line bg-card py-[0.35rem] pr-[0.35rem] pl-[0.85rem] shadow-[0_12px_40px_rgb(0_0_0/0.22)]',
				toneCls(toast)
			]}
			style:--life="{toast.duration}ms"
			animate:flip={{ duration: reduced() ? 0 : 200 }}
			in:fly={{ y: reduced() ? 0 : 24, duration: reduced() ? 0 : 260 }}
			out:fly={{ y: reduced() ? 0 : 12, duration: reduced() ? 0 : 160 }}
			onoutroend={closeWhenEmpty}
		>
			{#if toast.tone === 'ok'}
				<IconCheck class={iconCls} aria-hidden="true" />
			{:else if toast.tone === 'error'}
				<IconAlert class={iconCls} aria-hidden="true" />
			{:else}
				<IconInfo class={iconCls} aria-hidden="true" />
			{/if}
			<span class="min-w-0 py-[0.4rem] text-[0.9rem] font-semibold [overflow-wrap:anywhere]"
				>{toast.message}</span
			>
			{#if toast.action}
				<button
					type="button"
					class="min-h-10 shrink-0 rounded-[0.6rem] px-[0.7rem] py-0 text-[0.88rem] font-extrabold text-accent hover:bg-accent-soft"
					onclick={() => act(toast)}
				>
					{toast.action.label}
				</button>
			{/if}
			<button
				type="button"
				class="grid size-10 shrink-0 place-items-center rounded-[0.6rem] text-muted hover:bg-page-2 hover:text-strong"
				aria-label={m.toastDismiss()}
				onclick={() => toasts.dismiss(toast.id)}
			>
				<IconX class="size-4" aria-hidden="true" />
			</button>
			<!-- The bar is the clock: it pauses with the pointer or the focus on the notice. -->
			<span
				class="absolute inset-x-0 bottom-0 h-0.5 origin-left bg-[var(--tone)] animate-[toast-life_var(--life)_linear_forwards] motion-reduce:opacity-0 group-hover:[animation-play-state:paused] group-focus-within:[animation-play-state:paused]"
				aria-hidden="true"
				onanimationend={() => toasts.dismiss(toast.id)}
			></span>
		</div>
	{/each}
</div>

<style>
	@keyframes -global-toast-life {
		to {
			transform: scaleX(0);
		}
	}
</style>
