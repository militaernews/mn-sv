<script lang="ts">
	import { tick } from 'svelte';
	import { superForm } from 'sveltekit-superforms';
	import { valibotClient } from 'sveltekit-superforms/adapters';
	import SeoHead from '#lib/SeoHead.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import ChannelAvatar from '#lib/newsmix/components/ChannelAvatar.svelte';
	import ChannelForm from '#lib/newsmix/form/ChannelForm.svelte';
	import { newChannelSchema } from '#lib/newsmix/channelForm.js';
	import type { PageProps } from './$types';
	import type { CreateMessage } from './+page.server';

	let { data }: PageProps = $props();

	/** The channel that was just sent; the form is ready for the next one then. */
	let sent = $state<{ added: boolean; name: string; username: string; id: string } | null>(null);
	let card = $state<HTMLElement>();
	let fields = $state<ReturnType<typeof ChannelForm>>();

	// svelte-ignore state_referenced_locally
	const { form, errors, enhance, submitting, message } = superForm(data.form, {
		validators: valibotClient(newChannelSchema),
		// Keep the input when the channel could not be added, so it can be fixed.
		resetForm: false,
		taintedMessage: () => confirm(m.nmLeaveSure()),
		onSubmit: () => (sent = null),
		// No answer at all, for example offline: the form stays as it is.
		onError(): void {
			message.set({ kind: 'failed' } satisfies CreateMessage);
		},
		async onUpdated({ form: answer }) {
			const kind = (answer.message as CreateMessage | undefined)?.kind;
			if (kind !== 'created' && kind !== 'submitted') return;
			const { channelName: name, username = '', channelId: id } = answer.data;
			sent = { added: kind === 'created', name, username, id };
			const empty = { channelId: '', channelName: '', username: '', invite: '', bloats: [] };
			// The country stays: several channels in a row are often from the same one.
			form.set({ ...answer.data, ...empty }, { taint: 'untaint-all' });
			fields?.restart();
			await tick();
			card?.focus({ preventScroll: true });
			card?.scrollIntoView({ block: 'center' });
		}
	});

	const failure = $derived.by(() => {
		const kind = ($message as CreateMessage | undefined)?.kind;
		if (kind === 'failed') return { text: m.nmSubmitFailed() };
		if (kind !== 'exists') return null;
		const href = `/newsmix/channel/${Number($form.channelId)}`;
		return { text: m.nmExists(), href, link: m.nmSentOpen() };
	});
</script>

<SeoHead title={m.nmNewTitle()} description={m.nmNewText()} path="/newsmix/channel/new" />

<header>
	<h1 class="text-2xl font-extrabold tracking-tight sm:text-3xl">{m.nmNewTitle()}</h1>
	<p>{data.canModerate ? m.nmNewTextModerator() : m.nmNewText()}</p>
</header>

{#if sent}
	<div class="sent" tabindex="-1" bind:this={card} role="status">
		<ChannelAvatar name={sent.name} username={sent.username} size="md" />
		<div>
			<strong>{(sent.added ? m.nmSentCreated : m.nmSentWaiting)({ name: sent.name })}</strong>
			<p>
				{sent.added ? m.nmSentCreatedNext() : m.nmSentWaitingNext()}
				{m.nmSentAnother()}
			</p>
		</div>
		<div class="ways">
			{#if sent.added}
				<a class="nm-pill" href="/newsmix/channel/{sent.id}">{m.nmSentOpen()}</a>
				<a class="nm-pill is-strong" href="/newsmix/channel/{sent.id}/edit">{m.nmSentComplete()}</a>
			{:else}
				<a class="nm-pill" href="/newsmix/pending">{m.nmNavSubmissions()}</a>
			{/if}
		</div>
	</div>
{/if}

<ChannelForm
	bind:this={fields}
	mode="new"
	action="?/create"
	canModerate={data.canModerate}
	{form}
	{errors}
	{submitting}
	{enhance}
	{failure}
	first={data.first}
/>

<style>
	header {
		margin-bottom: 1rem;
	}
	header p {
		margin-top: 0.25rem;
		font-size: 0.9rem;
		line-height: 1.45;
		color: var(--muted);
	}
	.sent {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.75rem 0.9rem;
		margin-bottom: 1rem;
		border: 1px solid color-mix(in srgb, var(--color-success) 55%, transparent);
		border-radius: 1.1rem;
		background: color-mix(in srgb, var(--color-success) 12%, var(--card));
		padding: 0.9rem 1.1rem;
		font-size: 0.9rem;
		line-height: 1.45;
		color: var(--ink);
		outline: none;
		animation: arrive 260ms ease-out;
	}
	.sent > div:not(.ways) {
		min-width: 0;
		flex: 1 1 15rem;
	}
	.sent strong {
		font-size: 1.05rem;
		overflow-wrap: anywhere;
		color: var(--strong);
	}
	.ways {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}
	@keyframes arrive {
		from {
			opacity: 0;
			transform: translateY(-0.5rem);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.sent {
			animation: none;
		}
	}
</style>
