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
	import { PRIMARY, QUIET, TELEGRAM } from '#lib/profile/buttons.js';
	import { telegramInitData } from '#lib/telegram.js';
	import { viewer as shared, type ViewerPayload } from '#lib/viewer.svelte.js';
	import Arrival from './Arrival.svelte';
	import CodeField from './CodeField.svelte';
	import GiftBox from './GiftBox.svelte';
	import Notice from '#lib/Notice.svelte';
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
	{const brought = $derived(
		gift?.plan === 'max' || gift?.kind === 'max' ? m.planMax() : m.planPro()
	)}
	{const title = $derived(
		!gift
			? m.giftForYou()
			: gift.kind === 'reset'
				? m.giftResetDone()
				: m.giftGot({ plan: brought, date: formatDate(gift.exp ?? 0) })
	)}
	<Arrival bind:this={arrival} {title} tall>
		{#snippet picture()}
			<GiftBox {phase}>
				{#if gift}
					<div
						class="grid min-h-[6.5rem] w-[7.25rem] content-center justify-items-center gap-[0.1rem] rounded-[0.8rem] bg-accent px-2 pt-2 pb-8 text-sm font-bold leading-[1.25] text-accent-ink shadow-[0_0.75rem_1.5rem_-0.75rem_rgb(0_0_0/0.45)]"
					>
						{#if gift.kind === 'reset'}
							<IconRefresh class="size-7" aria-hidden="true" />
							<span>{m.giftFreshLimit()}</span>
						{:else}
							<strong class="text-[1.75rem] font-extrabold leading-[1.1]">{brought}</strong>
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
				<figure class="grid gap-[0.4rem] text-center">
					<div
						class="grid h-3 gap-[2px] overflow-hidden rounded-full"
						style:grid-template-columns="{had}fr {gift.days}fr"
						aria-hidden="true"
					>
						<span class="bg-[color-mix(in_oklab,var(--accent)_38%,var(--card))]"></span>
						<span
							class="origin-left bg-accent motion-safe:animate-[extend_420ms_cubic-bezier(0.22,1,0.36,1)_500ms_backwards]"
						></span>
					</div>
					<figcaption class="text-sm font-bold text-strong">
						{days(had)} + {days(gift.days)}
					</figcaption>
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
				<div class="grid [&>p+a]:mt-[1.125rem]">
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
					{#if known}<a
							href={signIn}
							class="mt-1 inline-flex min-h-11 items-center justify-self-center text-sm font-bold text-accent hover:underline"
							>{m.loginOther()}</a
						>{/if}
				</div>
			{:else}
				<div class="grid [&>p+a]:mt-[1.125rem]">
					{#if bot}
						<a href={bot} target="_blank" rel="noopener noreferrer" class={[TELEGRAM, 'w-full']}>
							{m.giftTelegram()}
						</a>
						<p class="mx-1 mt-2 text-sm leading-normal text-muted">{m.giftTelegramNote()}</p>
					{/if}
					<a href={signIn} class={[bot ? QUIET : PRIMARY, 'w-full']}>{m.loginHere()}</a>
					<p class="mx-1 mt-2 text-sm leading-normal text-muted">{m.giftHereNote()}</p>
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
	@keyframes -global-extend {
		from {
			transform: scaleX(0);
		}
	}
</style>
