<script lang="ts">
	/** The bot sends this link when a pass was paid but could not be put on the account. */
	import { page } from '$app/state';
	import IconTicket from '~icons/lucide/ticket';
	import ArrivalError from '#lib/arrival/ArrivalError.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { PRIMARY, QUIET } from '#lib/profile/buttons.js';
	import { CONTACT } from '#lib/site.js';

	const refused = $derived(page.status === 400);
</script>

<ArrivalError
	active={refused}
	title={m.activateFailed}
	lead={m.activateFailedHelp}
	icon={IconTicket}
>
	<div class="grid gap-3">
		<a href="/profile" class={[PRIMARY, 'w-full']}>
			{m.homeTaskOpen({ name: m.navProfile() })}
		</a>
		<a href={CONTACT} target="_blank" rel="noopener noreferrer" class={[QUIET, 'w-full']}>
			{m.aboutSupportCta()}
		</a>
	</div>
</ArrivalError>
