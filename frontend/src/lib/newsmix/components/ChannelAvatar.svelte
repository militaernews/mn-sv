<script lang="ts">
	/** A round channel logo. Tries the stored avatar, then Telegram's public
	 * userpic, then falls back to a coloured circle with the initial, like
	 * Telegram itself. The box is always round and has a fixed size, so nothing
	 * shifts while the image loads. */
	type Size = 'xs' | 'sm' | 'md' | 'lg' | 'xl';
	interface Props {
		username?: string | null;
		name: string;
		avatarUrl?: string | null;
		size?: Size;
		priority?: boolean;
		/** Channel id; marks the element for list ↔ detail view transitions. */
		transitionId?: number;
	}

	let {
		username = null,
		name,
		avatarUrl = null,
		size = 'md',
		priority = false,
		transitionId
	}: Props = $props();

	const PIXELS: Record<Size, number> = { xs: 28, sm: 40, md: 48, lg: 64, xl: 96 };
	const TEXT: Record<Size, string> = {
		xs: 'text-xs',
		sm: 'text-base',
		md: 'text-lg',
		lg: 'text-2xl',
		xl: 'text-4xl'
	};
	const COLORS = ['#e17076', '#faa774', '#a695e7', '#7bc862', '#6ec9cb', '#65aadd', '#ee7aae'];

	const handle = $derived(username?.replace(/^@/, '') || null);
	const sources = $derived(
		[avatarUrl, handle ? `https://t.me/i/userpic/160/${handle}.jpg` : null].filter(
			(source): source is string => Boolean(source)
		)
	);

	let attempt = $state(0);
	let loaded = $state(false);
	const src = $derived(sources[attempt] ?? null);

	// New props start over with the first source.
	$effect.pre(() => {
		void sources;
		attempt = 0;
		loaded = false;
	});

	// By code point, so a name that starts with an emoji does not show half of it.
	const initial = $derived(Array.from(name?.trim() ?? '')[0]?.toUpperCase() || '#');
	const color = $derived.by(() => {
		const key = handle || name || '';
		let hash = 0;
		for (let i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
		return COLORS[hash % COLORS.length];
	});

	function settle(img: HTMLImageElement) {
		// Telegram answers unknown handles with a 1×1 transparent image.
		if (img.naturalWidth <= 1 || img.naturalHeight <= 1) fail();
		else loaded = true;
	}

	function fail() {
		loaded = false;
		attempt += 1;
	}

	/** Images that finished before hydration never fire `load`. */
	function checkComplete(img: HTMLImageElement) {
		if (img.complete && img.naturalWidth > 0) settle(img);
	}
</script>

<span
	class="relative inline-flex shrink-0 overflow-hidden rounded-full select-none"
	style:width="{PIXELS[size]}px"
	style:height="{PIXELS[size]}px"
	data-nm-avatar={transitionId}
>
	<span
		class="absolute inset-0 flex items-center justify-center font-semibold text-white {TEXT[size]}"
		style:background-color={color}
		aria-hidden="true"
	>
		{initial}
	</span>
	{#if src}
		{#key src}
			<img
				{src}
				alt=""
				width={PIXELS[size]}
				height={PIXELS[size]}
				loading={priority ? 'eager' : 'lazy'}
				fetchpriority={priority ? 'high' : 'auto'}
				decoding="async"
				referrerpolicy="no-referrer"
				class="relative size-full rounded-full object-cover transition-opacity duration-300 motion-reduce:transition-none {loaded
					? 'opacity-100'
					: 'opacity-0'}"
				use:checkComplete
				onload={(event) => settle(event.currentTarget as HTMLImageElement)}
				onerror={fail}
			/>
		{/key}
	{/if}
</span>
