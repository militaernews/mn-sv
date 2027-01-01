<script lang="ts">
	import { enhance } from '$app/forms';
	import type { SubmitFunction } from './$types';
	import type { Snippet } from 'svelte';
	import IconCheck from '~icons/lucide/check';
	import IconCopy from '~icons/lucide/copy';
	import IconKey from '~icons/lucide/key-round';
	import IconLoader from '~icons/lucide/loader-circle';
	import Arrival from '#lib/arrival/Arrival.svelte';
	import { accessEnds, inviteState } from '#lib/arrival/invite.js';
	import Notice from '#lib/Notice.svelte';
	import Unlocks from '#lib/arrival/Unlocks.svelte';
	import { formatDate } from '#lib/date.js';
	import { localeState } from '#lib/locale.svelte.js';
	import Emblem from '#lib/login/Emblem.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { EXTRA_NEEDS } from '#lib/pricing/needs.js';
	import { PRIMARY, QUIET } from '#lib/profile/buttons.js';
	import { endsIn } from '#lib/profile/steps.js';
	import SeoHead from '#lib/SeoHead.svelte';
	import { copyText } from '#lib/toast.svelte.js';
	import { viewer } from '#lib/viewer.svelte.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const user = $derived(data.viewer?.user);
	const status = $derived(
		inviteState(data, {
			accepted: Boolean(form && 'welcome' in form),
			role: data.viewer?.role ?? 'free'
		})
	);
	const inside = $derived(status === 'welcome' || status === 'active');
	const over = $derived(status === 'expired' || status === 'closed');
	/** The step that is due: sign in, accept, start. */
	const due = $derived(inside ? 3 : status === 'ready' ? 2 : 1);

	const signIn = $derived(`/login?next=${encodeURIComponent(`/invite/${data.code}`)}`);
	/** What the pass says once there is one, before that what the invite will give. */
	const ends = $derived((inside && data.viewer?.expires) || accessEnds(data.expiresAt));

	let arrival = $state<Arrival>();
	let busy = $state(false);
	let unanswered = $state(false);

	const accept: SubmitFunction = () => {
		busy = true;
		unanswered = false;
		return async ({ result, update }) => {
			// Without an answer the invite is still open: stay here instead of showing an error page.
			if (result.type === 'error') unanswered = true;
			else {
				await update({ refreshAll: true });
				void viewer.refresh();
				// Accepted or refused: the button is gone, and with it the place of the reader.
				arrival?.announce();
			}
			busy = false;
		};
	};

	const line =
		"[&:not(:last-child)]:before:absolute [&:not(:last-child)]:before:top-[2.25rem] [&:not(:last-child)]:before:bottom-[0.25rem] [&:not(:last-child)]:before:left-[calc(1rem_-_1px)] [&:not(:last-child)]:before:w-[2px] [&:not(:last-child)]:before:rounded-[1px] [&:not(:last-child)]:before:bg-line [&:not(:last-child)]:before:content-[''] [&:not(:last-child)]:after:absolute [&:not(:last-child)]:after:top-[2.25rem] [&:not(:last-child)]:after:bottom-[0.25rem] [&:not(:last-child)]:after:left-[calc(1rem_-_1px)] [&:not(:last-child)]:after:w-[2px] [&:not(:last-child)]:after:rounded-[1px] [&:not(:last-child)]:after:bg-accent [&:not(:last-child)]:after:origin-top [&:not(:last-child)]:after:[transform:scaleY(0)] [&:not(:last-child)]:after:transition-[transform] [&:not(:last-child)]:after:duration-[250ms] [&:not(:last-child)]:after:ease-out [&:not(:last-child)]:after:content-[''] [&:not(:last-child)]:after:motion-reduce:transition-none";
	const para = 'text-sm leading-normal text-muted [overflow-wrap:anywhere]';
</script>

{#snippet step(number: number, heading: string, body?: Snippet)}
	<li
		class={[
			'relative grid grid-cols-[2rem_1fr] gap-[0.875rem] pb-5 last:pb-0',
			line,
			number < due && '[&:not(:last-child)]:after:[transform:none]',
			number === due && '[&_p]:text-ink'
		]}
		aria-current={number === due ? 'step' : undefined}
	>
		<span
			class={[
				'grid size-8 place-items-center rounded-full border-[1.5px] text-sm font-extrabold transition-colors duration-200 motion-reduce:transition-none',
				number < due
					? 'border-accent bg-accent text-accent-ink'
					: number === due
						? 'border-accent bg-accent-soft text-accent'
						: 'border-line text-muted'
			]}
			aria-hidden="true"
		>
			{#if number < due}<IconCheck />{:else}{number}{/if}
		</span>
		<div class="min-w-0">
			<h2
				class={[
					'py-[0.3rem] leading-[1.4]',
					number === due ? 'font-extrabold text-strong' : 'font-bold text-muted'
				]}
			>
				{heading}
			</h2>
			{@render body?.()}
		</div>
	</li>
{/snippet}

{#key localeState.value}
	{const greeting = $derived(data.username ? `${m.inviteHello()}, ${data.username}!` : '')}
	{const title = $derived(greeting || m.inviteTitle())}
	<SeoHead
		{title}
		description={greeting ? `${greeting} ${m.inviteText()}` : m.inviteText()}
		path="/invite/{data.code}"
	/>
	<Arrival
		bind:this={arrival}
		title={status === 'welcome'
			? m.inviteWelcome()
			: status === 'active'
				? m.inviteActive()
				: title}
	>
		{#snippet picture()}
			<Emblem
				mode={inside ? 'found' : busy ? 'looking' : 'still'}
				target={over ? null : { icon: IconKey }}
			/>
		{/snippet}
		{#snippet lead()}{inside ? m.inviteWelcomeText() : m.inviteLead()}{/snippet}

		{#if over}
			<Notice
				title={status === 'expired' ? m.inviteExpired() : m.inviteClosed()}
				text={status === 'expired'
					? m.inviteExpiredHelp({ date: formatDate(data.expiresAt) })
					: m.inviteClosedHelp()}
			>
				<a href="/profile" class={[QUIET, 'mt-3']}>{m.homeTaskOpen({ name: m.navProfile() })}</a>
			</Notice>
		{:else}
			{#if unanswered}<Notice title={m.giftOffline()} text={m.giftOfflineHelp()} />{/if}
			<ol class="grid">
				{#snippet account()}
					{#if user && status !== 'google'}
						{#if status === 'other'}<p class={[para, 'font-bold']}>{m.inviteWrongUser()}</p>{/if}
						<p class={para}>{m.inviteAs({ name: user.name, id: user.sub })}</p>
					{:else if user}
						<p class={para}>{m.inviteAsGoogle({ name: user.name })}</p>
					{/if}
					{#if due === 1}
						<p class={para}>{m.inviteBound()} <strong>{data.telegramId}</strong></p>
						<a href={signIn} class={[PRIMARY, 'mt-3 w-full']}>
							{user ? m.loginOther() : m.inviteLogin()}
						</a>
						<p class={[para, 'mt-[0.875rem]']}>{m.inviteElsewhere({ field: m.giftField() })}</p>
						<button
							type="button"
							class="inline-flex min-h-11 items-center gap-[0.4rem] text-left text-sm font-bold text-accent"
							onclick={() =>
								copyText(
									`${location.origin}/invite/${data.code}`,
									m.docsLinkCopied(),
									m.toastCopyFailed()
								)}
						>
							<IconCopy aria-hidden="true" />
							{m.inviteCopy()}
						</button>
					{/if}
				{/snippet}
				{#snippet accepting()}
					{#if due === 2}
						<form method="POST" use:enhance={accept}>
							<button type="submit" class={[PRIMARY, 'mt-3 w-full']} aria-busy={busy}>
								{#if busy}
									<IconLoader
										class="size-4.5 animate-spin motion-reduce:animate-none"
										aria-hidden="true"
									/>
								{/if}
								{m.inviteAccept()}
							</button>
						</form>
					{/if}
				{/snippet}
				{#snippet working()}
					<p class={para}>{m.inviteLasts({ date: formatDate(ends) })}</p>
					{#if due === 3}
						<p class={para}>{m.accessHere()}</p>
						<a href="/profile" class={[QUIET, 'mt-3 w-full']}>
							{m.homeTaskOpen({ name: m.navProfile() })}
						</a>
					{/if}
				{/snippet}
				{@render step(1, m.inviteStepSign(), account)}
				{@render step(
					2,
					inside
						? m.inviteStepAccepted()
						: m.inviteStepAccept({
								date: formatDate(data.expiresAt),
								time: endsIn(data.expiresAt, localeState.value)
							}),
					accepting
				)}
				{@render step(3, m.inviteStepStart(), working)}
			</ol>
		{/if}

		{#snippet aside()}
			<Unlocks title={m.inviteOpens()} open={inside}>
				<ul class="mt-4 grid gap-2 border-t border-line pt-4 text-sm leading-normal">
					{#each [m.inviteNoLimit, ...EXTRA_NEEDS.map((need) => need.label)] as label (label)}
						<li class="grid grid-cols-[1.125rem_1fr] gap-[0.625rem]">
							<IconCheck class="h-[1.5em] w-[1.125rem] text-accent" aria-hidden="true" />
							{label()}
						</li>
					{/each}
				</ul>
			</Unlocks>
		{/snippet}
	</Arrival>
{/key}
