<script lang="ts">
	import { superForm } from 'sveltekit-superforms';
	import { valibotClient } from 'sveltekit-superforms/adapters';
	import IconCircleCheck from '~icons/lucide/circle-check';
	import IconCircleAlert from '~icons/lucide/circle-alert';
	import SeoHead from '#lib/SeoHead.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import ChannelForm from '#lib/newsmix/components/ChannelForm.svelte';
	import { newChannelSchema } from '#lib/newsmix/channelForm.js';
	import type { PageProps } from './$types';
	import type { CreateMessage } from './+page.server';

	let { data }: PageProps = $props();

	// svelte-ignore state_referenced_locally
	const { form, errors, enhance, submitting, message } = superForm(data.form, {
		validators: valibotClient(newChannelSchema),
		// Keep the input when the channel could not be added, so it can be fixed.
		resetForm: false,
		onUpdated: ({ form }) => {
			const kind = (form.message as CreateMessage | undefined)?.kind;
			if (kind === 'created' || kind === 'submitted') reset();
		}
	});
	const reset = () =>
		form.set({ ...$form, channelId: '', channelName: '', username: '', invite: '', bloats: [] });

	const notices = $derived({
		created: { ok: true, text: m.nmCreated() },
		submitted: { ok: true, text: m.nmSubmitted() },
		exists: { ok: false, text: m.nmExists() },
		failed: { ok: false, text: m.nmSubmitFailed() }
	});
	const notice = $derived($message ? notices[($message as CreateMessage).kind] : null);
</script>

<SeoHead title={m.nmNewTitle()} description={m.nmNewText()} path="/newsmix/channel/new" />

<header class="mb-4">
	<h1 class="text-2xl font-extrabold tracking-tight sm:text-3xl">{m.nmNewTitle()}</h1>
	<p class="mt-1 text-sm text-base-content/60">
		{data.canModerate ? m.nmNewTextModerator() : m.nmNewText()}
	</p>
</header>

{#if notice}
	<div
		role={notice.ok ? 'status' : 'alert'}
		class="mb-4 alert rounded-box {notice.ok ? 'alert-success' : 'alert-error'}"
	>
		{#if notice.ok}
			<IconCircleCheck class="size-5" aria-hidden="true" />
		{:else}
			<IconCircleAlert class="size-5" aria-hidden="true" />
		{/if}
		<span class="text-sm">{notice.text}</span>
		{#if notice.ok && !data.canModerate}
			<a href="/newsmix/pending" class="btn btn-ghost btn-sm">{m.nmNavSubmissions()}</a>
		{/if}
	</div>
{/if}

<ChannelForm
	mode="new"
	action="?/create"
	canModerate={data.canModerate}
	{form}
	{errors}
	{submitting}
	{enhance}
/>
