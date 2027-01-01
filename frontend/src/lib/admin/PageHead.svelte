<script lang="ts">
	/** The title of an admin page, how old its figures are and a way to read them again. */
	import { onMount, untrack, type Snippet } from 'svelte';
	import { refreshAll } from '$app/navigation';
	import IconRefreshCw from '~icons/lucide/refresh-cw';
	import { ago } from '#lib/convert/time.js';
	import { formatDateTime } from '#lib/date.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import { pageKey, shortcuts } from '#lib/shortcuts.svelte.js';
	import { toasts } from '#lib/toast.svelte.js';

	let {
		title,
		text,
		at,
		every,
		unseen = false,
		code = false,
		children
	}: {
		title: string;
		text?: string;
		/** When the figures were read, in milliseconds. */
		at: number;
		/** Read them again after this many seconds. */
		every?: number;
		/** Go on while the tab is in the background, at a quarter of the pace. */
		unseen?: boolean;
		/** The title is a code: every character has to be told from the next. */
		code?: boolean;
		/** Buttons beside the refresh button. */
		children?: Snippet;
	} = $props();

	// The age moves on by itself. It starts at zero, so that server and browser agree.
	let now = $state(untrack(() => at));
	const age = $derived(Math.max(0, now - at));

	let busy = $state(false);
	/** `asked`: somebody pressed the button, so a missing connection needs an answer. */
	async function refresh(asked: boolean) {
		if (busy) return;
		if (!navigator.onLine) {
			// Reading now would replace the whole page with an error.
			if (asked) toasts.show(m.adminOffline(), { tone: 'error' });
			return;
		}
		busy = true;
		try {
			await refreshAll();
			now = Date.now();
		} finally {
			busy = false;
		}
	}

	let last = 0;
	onMount(() => {
		now = last = Date.now();
		const timer = setInterval(() => {
			now = Date.now();
			if (!every) return;
			const hidden = document.visibilityState !== 'visible';
			if (hidden && !unseen) return;
			if (now - last < every * 1000 * (hidden ? 4 : 1)) return;
			last = now;
			refresh(false);
		}, 5_000);
		return () => clearInterval(timer);
	});

	$effect(() => shortcuts.register([{ keys: ['R'], label: m.adminHealthRefresh }]));
	function onkeydown(event: KeyboardEvent) {
		if (pageKey(event) === 'r') refresh(true);
	}
</script>

<svelte:window {onkeydown} />

<header class="mb-5 flex flex-wrap items-end justify-between gap-x-5 gap-y-3">
	<div class="min-w-0 grow basis-72">
		<h1
			class={[
				'text-2xl font-extrabold text-strong sm:text-3xl',
				code ? 'font-mono tracking-normal [overflow-wrap:anywhere]' : 'tracking-tight'
			]}
		>
			{title}
		</h1>
		{#if text}<p class="mt-1 max-w-[65ch] text-sm text-pretty text-muted">{text}</p>{/if}
	</div>
	<div class="flex flex-wrap items-center gap-2">
		<time
			class="text-xs whitespace-nowrap text-muted"
			datetime={new Date(at).toISOString()}
			title={formatDateTime(at)}
		>
			{age < 10_000
				? m.adminCheckedNow()
				: m.adminChecked({ ago: ago(at, now, localeState.value) })}
		</time>
		<button
			type="button"
			class="btn h-auto min-h-11 rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
			onclick={() => refresh(true)}
			aria-disabled={busy}
			aria-keyshortcuts="r"
		>
			<IconRefreshCw
				class={['size-4', busy && 'animate-spin motion-reduce:animate-none']}
				aria-hidden="true"
			/>
			{m.adminHealthRefresh()}
		</button>
		{@render children?.()}
	</div>
</header>
