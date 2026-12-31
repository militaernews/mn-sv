<script lang="ts">
	/** An invite link that leads nowhere is mostly one that was cut off on the way. */
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import IconKey from '~icons/lucide/key-round';
	import ArrivalError from '#lib/arrival/ArrivalError.svelte';
	import CodeField from '#lib/arrival/CodeField.svelte';
	import { inviteCodeIn } from '#lib/arrival/invite.js';
	import { m } from '#lib/paraglide/messages.js';

	const lost = $derived(page.status === 400 || page.status === 404);
</script>

<ArrivalError active={lost} title={m.inviteUnknown} lead={m.inviteUnknownHelp} icon={IconKey}>
	<CodeField
		label={m.inviteField()}
		action={m.inviteCheck()}
		read={inviteCodeIn}
		unreadable={m.inviteFieldBad()}
		onfound={(code) => goto(`/invite/${code}`)}
	/>
</ArrivalError>
