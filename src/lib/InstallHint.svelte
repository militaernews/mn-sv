<script lang="ts">
	import { onMount } from 'svelte';
	import IconDownload from '~icons/lucide/download';
	import IconX from '~icons/lucide/x';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';

	const s = (key: string) =>
		(m as unknown as Record<string, (() => string) | undefined>)[key]?.() ?? '';
	const DISMISSED = 'mn-sv:install-dismissed';

	interface InstallEvent extends Event {
		prompt: () => Promise<void>;
		userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
	}

	let deferred = $state<InstallEvent | null>(null);
	let signedIn = $state(false);
	let ios = $state(false);
	let dismissed = $state(false);
	let visible = $state(false);

	const standalone = () =>
		window.matchMedia('(display-mode: standalone)').matches ||
		Boolean((navigator as Navigator & { standalone?: boolean }).standalone);

	function maybeShow() {
		visible = !dismissed && signedIn && (deferred !== null || ios);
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
			maybeShow();
		};
		const onInstalled = () => {
			deferred = null;
			visible = false;
		};
		window.addEventListener('beforeinstallprompt', onPrompt);
		window.addEventListener('appinstalled', onInstalled);

		fetch('/api/me')
			.then((response) => response.json())
			.then((data: { user: unknown }) => {
				signedIn = Boolean(data.user);
				maybeShow();
			})
			.catch(() => (signedIn = false));

		return () => {
			window.removeEventListener('beforeinstallprompt', onPrompt);
			window.removeEventListener('appinstalled', onInstalled);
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
			class="fixed inset-x-4 bottom-4 z-50 mx-auto flex max-w-md items-start gap-3 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4 shadow-2xl"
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
					<button type="button" class="btn mt-3 btn-primary btn-sm" onclick={install}>
						{s('installCta')}
					</button>
				{/if}
			</div>
			<button
				type="button"
				class="btn btn-ghost px-1 text-[var(--muted)] btn-sm"
				aria-label={s('installDismiss')}
				onclick={close}
			>
				<IconX class="size-4" />
			</button>
		</div>
	{/if}
{/key}
