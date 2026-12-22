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
	import Notice from '#lib/arrival/Notice.svelte';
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
</script>

{#snippet step(number: number, heading: string, body?: Snippet)}
	<li
		class={[number < due && 'is-done', number === due && 'is-due']}
		aria-current={number === due ? 'step' : undefined}
	>
		<span class="mark" aria-hidden="true">
			{#if number < due}<IconCheck />{:else}{number}{/if}
		</span>
		<div class="min-w-0">
			<h2>{heading}</h2>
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
			<ol class="path">
				{#snippet account()}
					{#if user && status !== 'google'}
						{#if status === 'other'}<p class="font-bold">{m.inviteWrongUser()}</p>{/if}
						<p>{m.inviteAs({ name: user.name, id: user.sub })}</p>
					{:else if user}
						<p>{m.inviteAsGoogle({ name: user.name })}</p>
					{/if}
					{#if due === 1}
						<p>{m.inviteBound()} <strong>{data.telegramId}</strong></p>
						<a href={signIn} class={[PRIMARY, 'deed']}>
							{user ? m.loginOther() : m.inviteLogin()}
						</a>
						<p class="aside">{m.inviteElsewhere({ field: m.giftField() })}</p>
						<button
							type="button"
							class="copy"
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
							<button type="submit" class={[PRIMARY, 'deed']} aria-busy={busy}>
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
					<p>{m.inviteLasts({ date: formatDate(ends) })}</p>
					{#if due === 3}
						<p>{m.accessHere()}</p>
						<a href="/profile" class={[QUIET, 'deed']}>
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
				<ul class="extras">
					{#each [m.inviteNoLimit, ...EXTRA_NEEDS.map((need) => need.label)] as label (label)}
						<li><IconCheck aria-hidden="true" /> {label()}</li>
					{/each}
				</ul>
			</Unlocks>
		{/snippet}
	</Arrival>
{/key}

<style>
	.path {
		display: grid;
	}
	.path li {
		position: relative;
		display: grid;
		grid-template-columns: 2rem 1fr;
		gap: 0.875rem;
		padding-bottom: 1.25rem;
	}
	.path li:last-child {
		padding-bottom: 0;
	}
	/* The line to the next step; it fills once this one is done. */
	.path li:not(:last-child)::before,
	.path li:not(:last-child)::after {
		content: '';
		position: absolute;
		inset: 2.25rem auto 0.25rem calc(1rem - 1px);
		width: 2px;
		border-radius: 1px;
		background: var(--line);
	}
	.path li:not(:last-child)::after {
		background: var(--accent);
		transform: scaleY(0);
		transform-origin: top;
		transition: transform 250ms ease-out;
	}
	.path li.is-done::after {
		transform: none;
	}
	.mark {
		display: grid;
		place-items: center;
		width: 2rem;
		height: 2rem;
		border: 1.5px solid var(--line);
		border-radius: 50%;
		font-size: 0.875rem;
		font-weight: 800;
		color: var(--muted);
		transition:
			background-color 200ms ease,
			border-color 200ms ease;
	}
	.is-due .mark {
		border-color: var(--accent);
		background: var(--accent-soft);
		color: var(--accent);
	}
	.is-done .mark {
		border-color: var(--accent);
		background: var(--accent);
		color: var(--accent-ink);
	}
	.path h2 {
		font-weight: 700;
		line-height: 1.4;
		padding-block: 0.3rem;
		color: var(--muted);
	}
	.path .is-due h2 {
		font-weight: 800;
		color: var(--strong);
	}
	.path p {
		font-size: 0.875rem;
		line-height: 1.5;
		color: var(--muted);
		overflow-wrap: anywhere;
	}
	.is-due p {
		color: var(--ink);
	}
	.path :global(.deed) {
		width: 100%;
		margin-top: 0.75rem;
	}
	.path .aside {
		margin-top: 0.875rem;
		color: var(--muted);
	}
	.copy {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.4rem;
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--accent);
		text-align: left;
	}

	.extras {
		display: grid;
		gap: 0.5rem;
		margin-top: 1rem;
		padding-top: 1rem;
		border-top: 1px solid var(--line);
		font-size: 0.875rem;
		line-height: 1.5;
	}
	.extras li {
		display: grid;
		grid-template-columns: 1.125rem 1fr;
		gap: 0.625rem;
	}
	.extras :global(svg) {
		width: 1.125rem;
		height: 1.5em;
		color: var(--accent);
	}
	@media (prefers-reduced-motion: reduce) {
		.path li::after,
		.mark {
			transition: none;
		}
	}
</style>
