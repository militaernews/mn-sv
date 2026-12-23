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

<header>
	<ChannelAvatar
		name={data.channel.name}
		username={data.channel.username}
		avatarUrl={data.currentAvatar}
		size="lg"
	/>
	<div>
		<h1 class="text-2xl font-extrabold tracking-tight sm:text-3xl">
			{data.canModerate ? m.nmEdit() : m.nmSuggestEdit()}
		</h1>
		<a href="/newsmix/channel/{data.channel.channelId}">{data.channel.name}</a>
	</div>
</header>

{#if !data.canModerate}
	<p class="review">
		<IconInfo class="size-5" aria-hidden="true" />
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

<style>
	header {
		display: flex;
		align-items: center;
		gap: 0.9rem;
		margin-bottom: 1rem;
	}
	header > div {
		min-width: 0;
	}
	header a {
		display: inline-block;
		margin-block: -0.5rem;
		padding-block: 0.75rem;
		font-size: 0.95rem;
		font-weight: 600;
		overflow-wrap: anywhere;
		color: var(--muted);
		text-decoration: underline;
		text-underline-offset: 0.2em;
	}
	.review {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		margin-bottom: 1rem;
		border: 1px solid color-mix(in srgb, var(--accent) 45%, var(--line));
		border-radius: 0.9rem;
		background: var(--accent-soft);
		padding: 0.7rem 0.9rem;
		font-size: 0.9rem;
		font-weight: 600;
		line-height: 1.4;
		color: var(--ink);
	}
	.review > :global(svg) {
		flex: none;
		color: var(--accent);
	}
</style>
