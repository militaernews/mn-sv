<script lang="ts">
	/** One gift code, from the wrapped box to what was in it. */
	import { onMount, tick } from 'svelte';
	import { goto, refreshAll } from '$app/navigation';
	import IconLoader from '~icons/lucide/loader-circle';
	import IconRefresh from '~icons/lucide/refresh-cw';
	import { formatDate } from '#lib/date.js';
	import {
		botGiftLink,
		GIFT_PROBLEMS,
		giftCodeIn,
		redeemGift,
		type Gift,
		type GiftProblem
	} from '#lib/gift.js';
	import { formatDuration } from '#lib/limits.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { signInFromTelegram } from '#lib/login/miniApp.js';
	import { m } from '#lib/paraglide/messages.js';
	import { daysLeft } from '#lib/pricing/planFit.js';
	import { PRIMARY, QUIET } from '#lib/profile/buttons.js';
	import { telegramInitData } from '#lib/telegram.js';
	import { viewer as shared, type ViewerPayload } from '#lib/viewer.svelte.js';
	import Arrival from './Arrival.svelte';
	import CodeField from './CodeField.svelte';
	import GiftBox from './GiftBox.svelte';
	import Notice from './Notice.svelte';
	import Unlocks from './Unlocks.svelte';

	let { code, viewer }: { code: string; viewer: ViewerPayload | null } = $props();

	const user = $derived(viewer?.user);
	/** Opened by Telegram, which can say by itself who is there. */
	let inTelegram = $state(false);
	onMount(() => {
		inTelegram = Boolean(telegramInitData());
	});

	let arrival = $state<Arrival>();
	let phase = $state<'closed' | 'opening' | 'open'>('closed');
	let problem = $state<GiftProblem | null>(null);
	/** Telegram's launch data was refused, so it cannot say who is there. */
	let stale = $state(false);
	let gift = $state.raw<Gift | null>(null);
	/** Days of the pass that ran before. */
	let had = $state(0);

	/** Still wrapped: what stands in the way is on the page now. */
	async function stay() {
		phase = 'closed';
		await tick();
		// The button may have made room for something else and taken the place of the reader along.
		if (document.activeElement === document.body) arrival?.announce();
	}

	async function open() {
		if (phase !== 'closed') return;
		phase = 'opening';
		problem = null;
		stale = false;
		// A pass only counts together with a sign-in. Without one the gift would be used up and gone.
		if (!user && inTelegram) {
			const answer = await signInFromTelegram();
			if (answer !== 'done') {
				if (answer === 'offline') problem = 'offline';
				else stale = true;
				return stay();
			}
			await refreshAll();
		}
		had = daysLeft(viewer?.expires ?? 0);
		const result = await redeemGift(code);
		if (!result.gift) {
			problem = result.problem;
			return stay();
		}
		gift = result.gift;
		phase = 'open';
		await Promise.all([refreshAll(), shared.refresh()]);
		arrival?.announce();
	}

	const again = $derived(problem === 'busy' || problem === 'offline');
	/** Nothing to open any more with this code. */
	const spent = $derived(problem !== null && !again && problem !== 'signin');
	const known = $derived(Boolean(user) && problem !== 'signin');
	const days = (count: number) => formatDuration(count * 86_400_000, localeState.value);
	const signIn = $derived(`/login?next=${encodeURIComponent(`/gift/${code}`)}`);
	const bot = $derived(botGiftLink(code));
</script>

{#key localeState.value}
	{const brought = $derived(gift?.kind === 'max' ? m.planMax() : m.planPro())}
	{const title = $derived(
		!gift
			? m.giftForYou()
			: gift.kind === 'reset'
				? m.giftResetDone()
				: m.giftGot({ plan: brought, date: formatDate(gift.exp ?? 0) })
	)}
	{const plan = $derived(
		{ max: m.planMax(), editor: m.profileRoleEditor() }[viewer?.role as 'max' | 'editor']
	)}
	<Arrival bind:this={arrival} {title} tall>
		{#snippet picture()}
			<GiftBox {phase}>
				{#if gift}
					<div class="ticket">
						{#if gift.kind === 'reset'}
							<IconRefresh class="size-7" aria-hidden="true" />
							<span>{m.giftFreshLimit()}</span>
						{:else}
							<strong>{brought}</strong>
							<span>{days(gift.days)}</span>
						{/if}
					</div>
				{/if}
			</GiftBox>
		{/snippet}
		{#snippet lead()}
			{#if phase === 'open' && gift}
				{#if gift.kind !== 'reset'}{m.accessHere()}{/if}
			{:else if known && user}
				{m.giftFor({
					name: user.name,
					provider: user.provider === 'telegram' ? 'Telegram' : 'Google'
				})}
			{:else}
				{inTelegram ? m.giftForTelegram() : m.giftForWhom()}
			{/if}
		{/snippet}

		{#if phase === 'open' && gift}
			{#if had && gift.kind !== 'reset'}
				<figure class="time">
					<div style:grid-template-columns="{had}fr {gift.days}fr" aria-hidden="true">
						<span></span><span></span>
					</div>
					<figcaption>{days(had)} + {days(gift.days)}</figcaption>
				</figure>
			{/if}
			<a href="/profile" class={[PRIMARY, 'w-full']}>
				{m.homeTaskOpen({ name: m.navProfile() })}
			</a>
		{:else}
			{#if stale}
				<Notice title={m.webappRefused()} text={m.webappRefusedHelp()} />
			{:else if problem}
				<Notice title={GIFT_PROBLEMS[problem].title()} text={GIFT_PROBLEMS[problem].help()} />
			{:else if plan}
				<Notice
					tone="hint"
					text={m.giftReplaces({ plan, date: formatDate(viewer?.expires ?? 0) })}
				/>
			{/if}

			{#if problem === 'invalid' || problem === 'unknown'}
				<CodeField
					label={m.giftField()}
					start={code}
					action={m.giftTry()}
					read={giftCodeIn}
					unreadable={m.giftInvalid()}
					onfound={(found) => (found === code ? open() : goto(`/gift/${found}`))}
				/>
			{:else if spent}
				<a href="/profile" class={[PRIMARY, 'w-full']}>
					{m.homeTaskOpen({ name: m.navProfile() })}
				</a>
			{:else if known || inTelegram}
				<div class="ways">
					<button
						type="button"
						class={[PRIMARY, 'w-full']}
						onclick={open}
						aria-busy={phase === 'opening'}
					>
						{#if phase === 'opening'}
							<IconLoader
								class="size-4.5 animate-spin motion-reduce:animate-none"
								aria-hidden="true"
							/>
							{m.giftLoading()}
						{:else}
							{again ? m.errorRetry() : m.giftOpen()}
						{/if}
					</button>
					{#if known}<a href={signIn} class="other">{m.loginOther()}</a>{/if}
				</div>
			{:else}
				<div class="ways">
					{#if bot}
						<a href={bot} target="_blank" rel="noopener noreferrer" class="telegram">
							{m.giftTelegram()}
						</a>
						<p>{m.giftTelegramNote()}</p>
					{/if}
					<a href={signIn} class={[bot ? QUIET : PRIMARY, 'w-full']}>{m.loginHere()}</a>
					<p>{m.giftHereNote()}</p>
				</div>
			{/if}
		{/if}

		{#snippet aside()}
			{const open = $derived(viewer?.rights.includes('apps') ?? false)}
			<Unlocks title={open ? m.profileToolsOpen() : m.profileToolsLocked()} {open} />
		{/snippet}
	</Arrival>
{/key}

<style>
	.ticket {
		display: grid;
		justify-items: center;
		align-content: center;
		gap: 0.1rem;
		width: 7.25rem;
		min-height: 6.5rem;
		padding: 0.5rem 0.5rem 2rem;
		border-radius: 0.8rem;
		background: var(--accent);
		color: var(--accent-ink);
		font-size: 0.875rem;
		font-weight: 700;
		line-height: 1.25;
		box-shadow: 0 0.75rem 1.5rem -0.75rem rgb(0 0 0 / 0.45);
	}
	.ticket strong {
		font-size: 1.75rem;
		font-weight: 800;
		line-height: 1.1;
	}
	.time {
		display: grid;
		gap: 0.4rem;
		text-align: center;
	}
	.time div {
		display: grid;
		gap: 2px;
		overflow: hidden;
		height: 0.75rem;
		border-radius: 999px;
	}
	.time span:first-child {
		background: color-mix(in oklab, var(--accent) 38%, var(--card));
	}
	.time span:last-child {
		background: var(--accent);
		transform-origin: left;
		animation: extend 420ms cubic-bezier(0.22, 1, 0.36, 1) 500ms backwards;
	}
	.time figcaption {
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--strong);
	}
	.ways {
		display: grid;
	}
	.ways p {
		margin: 0.5rem 0.25rem 0;
		font-size: 0.875rem;
		line-height: 1.5;
		color: var(--muted);
	}
	.ways p + a {
		margin-top: 1.125rem;
	}
	.telegram {
		display: flex;
		min-height: 3rem;
		align-items: center;
		justify-content: center;
		padding: 0.5rem 1.25rem;
		border-radius: 999px;
		/* Telegram's blue, dark enough for white text. */
		background: #1b78a8;
		color: #fff;
		font-weight: 700;
		line-height: 1.25;
		text-align: center;
		transition:
			transform 150ms ease,
			filter 150ms ease;
	}
	.telegram:hover {
		filter: brightness(1.1);
	}
	.telegram:active {
		transform: scale(0.98);
	}
	.other {
		justify-self: center;
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		margin-top: 0.25rem;
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--accent);
	}
	.other:hover {
		text-decoration: underline;
	}
	@keyframes extend {
		from {
			transform: scaleX(0);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.time span:last-child {
			animation: none;
		}
		.telegram {
			transition: none;
		}
	}
</style>
