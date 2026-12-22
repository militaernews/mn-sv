<script lang="ts">
	/** Push messages to this browser. The switch shows what is true here, not what another
	 *  device of the same account has turned on. */
	import { onMount } from 'svelte';
	import IconBell from '~icons/lucide/bell';
	import { localeState } from '#lib/locale.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import Pane from './Pane.svelte';

	let {
		publicKey,
		daily
	}: { publicKey: string; /** The one daily message is sent for this plan. */ daily: boolean } =
		$props();

	let supported = $state<boolean | null>(null);
	let on = $state(false);
	let busy = $state(false);
	let note = $state('');
	/** The message goes out at 06:00 UTC; only the browser knows the reader's clock. */
	let clock = $state('6:00 UTC');

	/** `serviceWorker.ready` would wait forever where no worker is registered. */
	const registered = () => navigator.serviceWorker.getRegistration();

	onMount(() => {
		clock = new Intl.DateTimeFormat(localeState.value, { timeStyle: 'short' }).format(
			new Date().setUTCHours(6, 0, 0, 0)
		);
		supported = 'serviceWorker' in navigator && 'PushManager' in window;
		if (supported) void look();
	});

	async function look() {
		try {
			const [worker, answer] = await Promise.all([registered(), fetch('/api/push')]);
			const here = await worker?.pushManager.getSubscription();
			on = Boolean(here) && answer.ok && Boolean((await answer.json()).enabled);
		} catch {
			// Unknown counts as off: turning it on asks again for everything it needs.
		}
	}

	const send = (method: 'POST' | 'DELETE', subscription: PushSubscription) =>
		fetch(`/api/push?lang=${localeState.value}`, {
			method,
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify(subscription.toJSON())
		});

	async function turnOn() {
		if ((await Notification.requestPermission()) !== 'granted') {
			note = m.profileNotificationsDenied();
			return;
		}
		const worker = await registered();
		if (!worker) throw new Error('No service worker');
		const subscription =
			(await worker.pushManager.getSubscription()) ??
			(await worker.pushManager.subscribe({
				userVisibleOnly: true,
				applicationServerKey: bytes(publicKey)
			}));
		if (!(await send('POST', subscription)).ok) throw new Error('Not saved');
		on = true;
		note = m.profileNotificationsTest();
	}

	async function turnOff() {
		const subscription = await (await registered())?.pushManager.getSubscription();
		if (subscription) {
			await send('DELETE', subscription);
			await subscription.unsubscribe();
		}
		on = false;
		note = m.profileNotificationsOff();
	}

	async function change(input: HTMLInputElement) {
		const want = input.checked;
		if (!busy) {
			busy = true;
			note = '';
			try {
				await (want ? turnOn() : turnOff());
			} catch {
				note = m.profileNotifyFailed();
			}
			busy = false;
		}
		// Whatever happened, the switch shows the truth.
		input.checked = on;
	}

	function bytes(key: string): Uint8Array<ArrayBuffer> {
		const raw = atob(
			key
				.replace(/-/g, '+')
				.replace(/_/g, '/')
				.padEnd(Math.ceil(key.length / 4) * 4, '=')
		);
		return Uint8Array.from(raw, (char) => char.charCodeAt(0));
	}
</script>

<!-- Only Pro gets a message so far. Others see this while they still have it turned on. -->
{#if daily || on}
	<Pane id="notify-title" title={m.profileNotificationsTitle()} icon={IconBell}>
		{#snippet side()}
			{#if supported !== false}
				<label class="hit">
					<span class="sr-only">{m.profileNotificationsTitle()}</span>
					<input
						type="checkbox"
						role="switch"
						class="toggle toggle-primary"
						checked={on}
						aria-busy={busy}
						aria-describedby="notify-text"
						onchange={(event) => change(event.currentTarget)}
					/>
				</label>
			{/if}
		{/snippet}
		<p id="notify-text">
			{daily ? m.profileNotifyDaily({ time: clock }) : m.profileNotifyNone()}
		</p>
		<p class="note" role="status">
			{supported === false ? m.profileNotificationsUnavailable() : note}
		</p>
	</Pane>
{/if}

<style>
	.hit {
		display: grid;
		place-items: center;
		min-width: 2.75rem;
		min-height: 2.75rem;
		margin-right: -0.4rem;
		cursor: pointer;
	}
	p {
		margin-top: 0.4rem;
		color: var(--muted);
	}
	.note {
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--ink);
	}
	/* Still there for screen readers, so they hear the text when it comes. */
	.note:empty {
		margin: 0;
	}
</style>
