<script lang="ts">
	import { superForm } from 'sveltekit-superforms';
	import { valibotClient } from 'sveltekit-superforms/adapters';
	import IconInfo from '~icons/lucide/info';
	import IconCircleAlert from '~icons/lucide/circle-alert';
	import SeoHead from '#lib/SeoHead.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import ChannelAvatar from '#lib/newsmix/components/ChannelAvatar.svelte';
	import ChannelForm from '#lib/newsmix/components/ChannelForm.svelte';
	import { editChannelSchema } from '#lib/newsmix/channelForm.js';
	import type { PageProps } from './$types';
	import type { EditMessage } from './+page.server';

	let { data }: PageProps = $props();

	// svelte-ignore state_referenced_locally
	const { form, errors, enhance, submitting, message, tainted } = superForm(data.form, {
		validators: valibotClient(editChannelSchema),
		resetForm: false
	});
</script>

<SeoHead
	title={m.nmEditTitle({ name: data.channel.name })}
	description={m.nmEditText()}
	path="/newsmix/channel/{data.channel.channelId}/edit"
/>

<header class="mb-4 flex items-center gap-3">
	<ChannelAvatar
		name={data.channel.name}
		username={data.channel.username}
		avatarUrl={data.currentAvatar}
		size="md"
	/>
	<div class="min-w-0">
		<h1 class="truncate text-2xl font-extrabold tracking-tight sm:text-3xl">
			{data.canModerate ? m.nmEdit() : m.nmSuggestEdit()}
		</h1>
		<a
			href="/newsmix/channel/{data.channel.channelId}"
			class="block truncate text-sm text-base-content/60 hover:underline">{data.channel.name}</a
		>
	</div>
</header>

{#if !data.canModerate}
	<div role="note" class="mb-4 alert rounded-box alert-soft alert-info">
		<IconInfo class="size-5" aria-hidden="true" />
		<span class="text-sm">{data.hasPending ? m.nmEditPending() : m.nmEditText()}</span>
	</div>
{/if}

{#if $message}
	<div role="alert" class="mb-4 alert rounded-box alert-error">
		<IconCircleAlert class="size-5" aria-hidden="true" />
		<span class="text-sm">
			{($message as EditMessage).kind === 'upload-failed' ? m.nmUploadFailed() : m.nmSaveFailed()}
		</span>
	</div>
{/if}

<ChannelForm
	mode="edit"
	canModerate={data.canModerate}
	{form}
	{errors}
	{submitting}
	{enhance}
	currentAvatar={data.currentAvatar}
	destinations={data.destinations}
	account={data.account}
	suggestion={data.suggestion}
	dirty={Boolean($tainted)}
/>
