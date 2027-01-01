<script lang="ts">
	import { superForm } from 'sveltekit-superforms';
	import { valibotClient } from 'sveltekit-superforms/adapters';
	import IconInfo from '~icons/lucide/info';
	import SeoHead from '#lib/SeoHead.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import ChannelAvatar from '#lib/newsmix/components/ChannelAvatar.svelte';
	import ChannelForm from '#lib/newsmix/form/ChannelForm.svelte';
	import { editChannelSchema } from '#lib/newsmix/channelForm.js';
	import type { PageProps } from './$types';
	import type { EditMessage } from './+page.server';

	let { data }: PageProps = $props();

	// svelte-ignore state_referenced_locally
	const { form, errors, enhance, submitting, message } = superForm(data.form, {
		validators: valibotClient(editChannelSchema),
		resetForm: false,
		taintedMessage: () => confirm(m.nmLeaveSure()),
		// No answer at all, for example offline: the form stays as it is.
		onError(): void {
			message.set({ kind: 'failed' } satisfies EditMessage);
		}
	});
	const failure = $derived.by(() => {
		const kind = ($message as EditMessage | undefined)?.kind;
		if (!kind) return null;
		return { text: kind === 'upload-failed' ? m.nmUploadFailed() : m.nmSaveFailed() };
	});
</script>

<SeoHead
	title={m.nmEditTitle({ name: data.channel.name })}
	description={m.nmEditText()}
	path="/newsmix/channel/{data.channel.channelId}/edit"
/>

<header class="mb-4 flex items-center gap-[0.9rem]">
	<ChannelAvatar
		name={data.channel.name}
		username={data.channel.username}
		avatarUrl={data.currentAvatar}
		size="lg"
	/>
	<div class="min-w-0">
		<h1 class="text-2xl font-extrabold tracking-tight sm:text-3xl">
			{data.canModerate ? m.nmEdit() : m.nmSuggestEdit()}
		</h1>
		<a
			class="-my-2 inline-block py-3 text-[0.95rem] font-semibold text-muted underline underline-offset-[0.2em] [overflow-wrap:anywhere]"
			href="/newsmix/channel/{data.channel.channelId}">{data.channel.name}</a
		>
	</div>
</header>

{#if !data.canModerate}
	<p
		class="mb-4 flex items-center gap-[0.6rem] rounded-[0.9rem] border border-[color-mix(in_srgb,var(--accent)_45%,var(--line))] bg-accent-soft px-[0.9rem] py-[0.7rem] text-[0.9rem] leading-[1.4] font-semibold text-ink"
	>
		<IconInfo class="size-5 flex-none text-accent" aria-hidden="true" />
		{data.hasPending ? m.nmEditPending() : m.nmEditText()}
	</p>
{/if}

<ChannelForm
	mode="edit"
	canModerate={data.canModerate}
	{form}
	{errors}
	{submitting}
	{enhance}
	{failure}
	channel={data.row}
	currentAvatar={data.currentAvatar}
	destinations={data.destinations}
	account={data.account}
	suggestion={data.suggestion}
/>
