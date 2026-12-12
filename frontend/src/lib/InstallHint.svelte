<script lang="ts">
	import { onMount } from 'svelte';
	import IconDownload from '~icons/lucide/download';
	import IconX from '~icons/lucide/x';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { viewer } from '#lib/viewer.svelte.js';

	const s = (key: string) =>
		(m as unknown as Record<string, (() => string) | undefined>)[key]?.() ?? '';
	const DISMISSED = 'mn-sv:install-dismissed';

	interface InstallEvent extends Event {
		prompt: () => Promise<void>;
		userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
	}

	let deferred = $state<InstallEvent | null>(null);
	let ios = $state(false);
	let dismissed = $state(false);
	let visible = $state(false);

	const standalone = () =>
		window.matchMedia('(display-mode: standalone)').matches ||
		Boolean((navigator as Navigator & { standalone?: boolean }).standalone);

	function maybeShow() {
		visible = !dismissed && (deferred !== null || ios);
	}

	onMount(() => {
		try {
			dismissed = localStorage.getItem(DISMISSED) === '1';
		} catch {
			// Storage can be unavailable in private browsing.
		}
		if (standalone()) return;

		ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
		const onPrompt = (event: Event) => {
			event.preventDefault();
			deferred = event as InstallEvent;
			// Show after a short delay so it doesn't pop up immediately on load.
			setTimeout(maybeShow, 3000);
		};
		const onInstalled = () => {
			deferred = null;
			visible = false;
		};
		window.addEventListener('beforeinstallprompt', onPrompt);
		window.addEventListener('appinstalled', onInstalled);

		let iosTimer: ReturnType<typeof setTimeout> | undefined;
		let revealIos: (() => void) | undefined;
		// iOS has no beforeinstallprompt; show the hint after the user has engaged a bit.
		if (ios) {
			revealIos = () => {
				setTimeout(maybeShow, 4000);
				if (revealIos) window.removeEventListener('scroll', revealIos);
			};
			window.addEventListener('scroll', revealIos, { passive: true, once: true });
			// Fallback: show after 12s even without scroll.
			iosTimer = setTimeout(maybeShow, 12000);
		}

		return () => {
			window.removeEventListener('beforeinstallprompt', onPrompt);
			window.removeEventListener('appinstalled', onInstalled);
			if (revealIos) window.removeEventListener('scroll', revealIos);
			clearTimeout(iosTimer);
		};
	});

	async function install() {
		if (!deferred) return;
		await deferred.prompt();
		await deferred.userChoice.catch(() => undefined);
		deferred = null;
		visible = false;
	}

	function close() {
		visible = false;
		dismissed = true;
		try {
			localStorage.setItem(DISMISSED, '1');
		} catch {
			// Ignore storage failures.
		}
	}
</script>

{#key localeState.value}
	{#if visible}
		<div
			class="install-hint fixed inset-x-4 bottom-4 z-50 mx-auto flex max-w-md items-start gap-3 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4 shadow-2xl"
			role="status"
		>
			<span
				class="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]"
			>
				<IconDownload class="size-5" aria-hidden="true" />
			</span>
			<div class="min-w-0 flex-1">
				<strong class="block text-sm font-extrabold text-[var(--strong)]">
					{s('installTitle')}
				</strong>
				<p class="mt-1 text-xs leading-relaxed text-[var(--muted)]">
					{ios ? s('installIosText') : s('installText')}
				</p>
				{#if deferred}
					<button type="button" class="btn btn-primary btn-sm mt-3" onclick={install}>
						{s('installCta')}
					</button>
				{/if}
			</div>
			<button
				type="button"
				class="btn btn-ghost btn-sm px-1 text-[var(--muted)]"
				aria-label={s('installDismiss')}
				onclick={close}
			>
				<IconX class="size-4" />
			</button>
		</div>
	{/if}
{/key}

<style>
	.install-hint {
		animation: install-slide-up 0.35s cubic-bezier(0.22, 1, 0.36, 1) both;
	}
	@keyframes install-slide-up {
		from {
			opacity: 0;
			transform: translateY(1rem);
		}
		to {
			opacity: 1;
			transform: translateY(0);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.install-hint {
			animation: none;
		}
	}
</style>
