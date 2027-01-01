<script lang="ts">
	/** Puts a country on the reader's own list, or takes it off. */
	import { onMount } from 'svelte';
	import IconStar from '~icons/lucide/star';
	import { m } from '../paraglide/messages.js';
	import { toasts } from '../toast.svelte.js';
	import { MOST_FOLLOWED, followed } from './followed.svelte.js';

	interface Props {
		code: string;
		name: string;
		/** The newest report of the country, which counts as seen. */
		at?: number;
		/** Only the star, where the name of the country stands right beside it. */
		bare?: boolean;
	}
	let { code, name, at = 0, bare = false }: Props = $props();

	onMount(() => followed.ensureLoaded());
	const on = $derived(followed.has(code));

	function toggle(event: MouseEvent) {
		event.preventDefault();
		if (!followed.toggle(code, at)) toasts.show(m.intelFollowFull({ count: MOST_FOLLOWED }));
	}
</script>

<button
	type="button"
	class={[
		'inline-flex min-h-11 flex-none items-center justify-center gap-[0.45rem] rounded-full border text-sm font-bold transition-[border-color,background-color,color] duration-150 ease-[ease] hover:border-accent hover:text-accent motion-reduce:transition-none',
		bare
			? `w-11 p-0 ${on ? 'border-transparent bg-transparent text-accent' : 'border-transparent bg-transparent text-muted'}`
			: on
				? 'border-[color-mix(in_srgb,var(--accent)_45%,transparent)] bg-accent-soft px-4 text-accent'
				: 'border-line bg-card px-4 text-strong'
	]}
	aria-pressed={on}
	aria-label="{m.intelFollow()}: {name}"
	title={on ? m.intelFollowing() : m.intelFollow()}
	onclick={toggle}
>
	{#key on}<span
			class={['grid', on && 'motion-safe:animate-[intel-pop_260ms_cubic-bezier(0.3,1.6,0.6,1)]']}
			><IconStar class={['size-4', on && 'fill-current']} aria-hidden="true" /></span
		>{/key}
	{#if !bare}{on ? m.intelFollowing() : m.intelFollow()}{/if}
</button>

<style>
	@keyframes -global-intel-pop {
		from {
			transform: scale(0.5);
		}
	}
</style>
