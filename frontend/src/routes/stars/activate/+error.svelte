<script lang="ts">
	/** The bot sends this link when a pass was paid but could not be put on the account. */
	import { page } from '$app/state';
	import IconTicket from '~icons/lucide/ticket';
	import Arrival from '#lib/arrival/Arrival.svelte';
	import { localeState } from '#lib/locale.svelte.js';
	import Emblem from '#lib/login/Emblem.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { PRIMARY, QUIET } from '#lib/profile/buttons.js';
	import { CONTACT } from '#lib/site.js';
	import ErrorPage from '../../+error.svelte';

	const refused = $derived(page.status === 400);
</script>

<svelte:head>
	{#if refused}
		{#key localeState.value}<title>{m.activateFailed()} · MilitärNews</title>{/key}
	{/if}
</svelte:head>

{#if refused}
	{#key localeState.value}
		<Arrival title={m.activateFailed()}>
			{#snippet picture()}<Emblem mode="still" target={{ icon: IconTicket }} />{/snippet}
			{#snippet lead()}{m.activateFailedHelp()}{/snippet}
			<div class="grid gap-3">
				<a href="/profile" class={[PRIMARY, 'w-full']}>
					{m.homeTaskOpen({ name: m.navProfile() })}
				</a>
				<a href={CONTACT} target="_blank" rel="noopener noreferrer" class={[QUIET, 'w-full']}>
					{m.aboutSupportCta()}
				</a>
			</div>
		</Arrival>
	{/key}
{:else}
	<ErrorPage />
{/if}
