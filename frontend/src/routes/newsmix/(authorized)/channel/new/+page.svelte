<script lang="ts">
	import { tick } from 'svelte';
	import { superForm } from 'sveltekit-superforms';
	import { valibotClient } from 'sveltekit-superforms/adapters';
	import PageHeader from '#lib/PageHeader.svelte';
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

<PageHeader
	title={m.nmNewTitle()}
	lead={data.canModerate ? m.nmNewTextModerator() : m.nmNewText()}
	back={{ href: '/newsmix', label: m.nmNavChannels() }}
/>

{#if sent}
	<div
		class="mb-4 flex flex-wrap items-center gap-x-[0.9rem] gap-y-3 rounded-[1.1rem] border border-[color-mix(in_srgb,var(--color-success)_55%,transparent)] bg-[color-mix(in_srgb,var(--color-success)_12%,var(--card))] px-[1.1rem] py-[0.9rem] text-[0.9rem] leading-[1.45] text-ink outline-none motion-safe:animate-[nm-sent-arrive_260ms_ease-out]"
		tabindex="-1"
		bind:this={card}
		role="status"
	>
		<ChannelAvatar name={sent.name} username={sent.username} size="md" />
		<div class="min-w-0 flex-[1_1_15rem]">
			<strong class="text-[1.05rem] text-strong [overflow-wrap:anywhere]"
				>{(sent.added ? m.nmSentCreated : m.nmSentWaiting)({ name: sent.name })}</strong
			>
			<p>
				{sent.added ? m.nmSentCreatedNext() : m.nmSentWaitingNext()}
				{m.nmSentAnother()}
			</p>
		</div>
		<div class="flex flex-wrap gap-2">
			{#if sent.added}
				<a
					class="btn h-auto min-h-11 flex-none rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent aria-pressed:border-accent aria-pressed:bg-accent-soft active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
					href="/newsmix/channel/{sent.id}">{m.nmSentOpen()}</a
				>
				<a
					class="btn btn-primary h-auto min-h-11 flex-none rounded-full border-transparent px-4 text-sm font-bold shadow-none transition-colors active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
					href="/newsmix/channel/{sent.id}/edit">{m.nmSentComplete()}</a
				>
			{:else}
				<a
					class="btn h-auto min-h-11 flex-none rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent aria-pressed:border-accent aria-pressed:bg-accent-soft active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
					href="/newsmix/pending">{m.nmNavSubmissions()}</a
				>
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
	@keyframes -global-nm-sent-arrive {
		from {
			opacity: 0;
			transform: translateY(-0.5rem);
		}
	}
</style>
