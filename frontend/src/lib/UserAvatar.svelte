<script lang="ts">
	/** A user's profile picture, with their initials underneath when there is none or it fails. */
	import { initials } from './userAvatar.js';

	let {
		name,
		picture = null,
		fallback = null
	}: {
		name: string;
		/** Avatar URL from Google or Telegram. */
		picture?: string | null;
		/** Another source to try when the login carried no picture. */
		fallback?: string | null;
	} = $props();

	let primaryFailed = $state(false);
	let fallbackReady = $state(false);
	let key = $state('');

	$effect(() => {
		const next = `${picture ?? ''}|${fallback ?? ''}`;
		if (next === key) return;
		key = next;
		primaryFailed = false;
		fallbackReady = false;
	});

	$effect(() => {
		if (!fallback || (picture && !primaryFailed)) return;
		let cancelled = false;
		const image = new Image();
		image.onload = () => {
			if (!cancelled) fallbackReady = true;
		};
		image.onerror = () => {
			if (!cancelled) fallbackReady = false;
		};
		image.src = fallback;
		return () => {
			cancelled = true;
			image.onload = null;
			image.onerror = null;
		};
	});

	const src = $derived(
		picture && !primaryFailed ? picture : fallback && fallbackReady ? fallback : null
	);
	const letters = $derived(initials(name));
</script>

<span
	class="relative grid size-full place-items-center overflow-hidden rounded-full bg-accent-soft"
>
	{#if src}
		<img
			{src}
			alt=""
			class="absolute inset-0 size-full rounded-full object-cover"
			referrerpolicy="no-referrer"
			onerror={() => {
				if (src === picture) primaryFailed = true;
				else fallbackReady = false;
			}}
		/>
	{:else}
		<span
			class="text-[0.72rem] font-extrabold tracking-[0.02em] text-accent uppercase select-none"
			aria-hidden="true">{letters}</span
		>
	{/if}
</span>
