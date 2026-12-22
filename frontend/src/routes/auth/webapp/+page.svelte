<script lang="ts">
	/** Where the buttons of the bot open the site. Telegram says who is there, so the visitor is
	 *  signed in and sent on. Opened anywhere else, the page says which way leads in. */
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import Arrival from '#lib/arrival/Arrival.svelte';
	import Notice from '#lib/arrival/Notice.svelte';
	import { contentLang, localeState } from '#lib/locale.svelte.js';
	import Emblem from '#lib/login/Emblem.svelte';
	import { signInFromTelegram, type MiniAppAnswer } from '#lib/login/miniApp.js';
	import { targetOf } from '#lib/login/target.js';
	import { m } from '#lib/paraglide/messages.js';
	import { PRIMARY, QUIET, TELEGRAM } from '#lib/profile/buttons.js';
	import { safeNext } from '#lib/safeNext.js';
	import SeoHead from '#lib/SeoHead.svelte';
	import { viewer } from '#lib/viewer.svelte.js';

	const BOT = 'https://t.me/MilitaerBot?start=webapp';

	let arrival = $state<Arrival>();
	/** Empty while Telegram's details are checked. */
	let answer = $state<MiniAppAnswer | null>(null);
	// The page is prerendered, so its address is read in the browser only.
	let next = $state('/profile');
	const target = $derived(targetOf(next, contentLang(localeState.value)));
	const signIn = $derived(`/login?next=${encodeURIComponent(next)}`);

	async function enter() {
		answer = null;
		answer = await signInFromTelegram();
		if (answer !== 'done') return arrival?.announce();
		void viewer.refresh();
		await goto(next, { refreshAll: true });
	}

	onMount(() => {
		next = safeNext(new URLSearchParams(window.location.search).get('next') || '/profile');
		void viewer.ensure();
		void enter();
	});
</script>

{#snippet bot()}
	<a href={BOT} target="_blank" rel="noopener noreferrer" class={[TELEGRAM, 'w-full']}>
		{m.webappOpenBot()}
	</a>
{/snippet}

{#key localeState.value}
	<SeoHead title={m.webappTitle()} description={m.webappText()} path="/auth/webapp" />
	<Arrival
		bind:this={arrival}
		title={answer === 'done'
			? m.webappSigned()
			: answer === 'outside'
				? m.webappOutside()
				: answer
					? m.loginTitle()
					: m.webappSigning()}
	>
		{#snippet picture()}
			<Emblem
				mode={answer === 'done' ? 'found' : answer ? 'still' : 'looking'}
				target={answer === 'outside' ? null : target}
			/>
		{/snippet}
		{#snippet lead()}
			{#if answer === 'outside'}
				{m.webappOutsideHelp()}
			{:else if target}
				{m.loginThen()} <strong>{target.name}</strong>
			{/if}
		{/snippet}

		{#if answer === 'outside'}
			<div class="grid gap-3">
				{#if viewer.user}
					<p class="text-sm">
						{m.loginKnown()}: {m.loginKnownAs({
							name: viewer.user.name,
							provider: viewer.user.provider === 'telegram' ? 'Telegram' : 'Google'
						})}
					</p>
					<a href={next} class={[PRIMARY, 'w-full']}>
						{m.homeTaskOpen({ name: target?.name ?? m.navHome() })}
					</a>
				{:else}
					{@render bot()}
					<a href={signIn} class={[QUIET, 'w-full']}>{m.loginHere()}</a>
				{/if}
			</div>
		{:else if answer === 'refused'}
			<Notice title={m.webappRefused()} text={m.webappRefusedHelp()} />
			{@render bot()}
		{:else if answer === 'offline'}
			<Notice title={m.giftOffline()} text={m.giftOfflineHelp()} />
			<button type="button" class={[PRIMARY, 'w-full']} onclick={enter}>{m.errorRetry()}</button>
		{/if}
	</Arrival>
{/key}
