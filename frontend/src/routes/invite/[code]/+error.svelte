<script lang="ts">
	/** An invite link that leads nowhere is mostly one that was cut off on the way. */
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import IconKey from '~icons/lucide/key-round';
	import Arrival from '#lib/arrival/Arrival.svelte';
	import CodeField from '#lib/arrival/CodeField.svelte';
	import { inviteCodeIn } from '#lib/arrival/invite.js';
	import { localeState } from '#lib/locale.svelte.js';
	import Emblem from '#lib/login/Emblem.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import ErrorPage from '../../+error.svelte';

	const lost = $derived(page.status === 400 || page.status === 404);
</script>

<svelte:head>
	{#if lost}
		{#key localeState.value}<title>{m.inviteUnknown()} · MilitärNews</title>{/key}
	{/if}
</svelte:head>

{#if lost}
	{#key localeState.value}
		<Arrival title={m.inviteUnknown()}>
			{#snippet picture()}<Emblem mode="still" target={{ icon: IconKey }} />{/snippet}
			{#snippet lead()}{m.inviteUnknownHelp()}{/snippet}
			<CodeField
				label={m.inviteField()}
				action={m.inviteCheck()}
				read={inviteCodeIn}
				unreadable={m.inviteFieldBad()}
				onfound={(code) => goto(`/invite/${code}`)}
			/>
		</Arrival>
	{/key}
{:else}
	<ErrorPage />
{/if}
