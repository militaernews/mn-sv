<script lang="ts">
	import { onMount } from 'svelte';
	import { prefersReducedMotion } from 'svelte/motion';
	import { slide } from 'svelte/transition';
	import { goto } from '$app/navigation';
	import IconArrow from '~icons/lucide/arrow-right';
	import IconCopy from '~icons/lucide/copy';
	import IconHistory from '~icons/lucide/history';
	import IconLock from '~icons/lucide/lock-keyhole';
	import IconRefresh from '~icons/lucide/refresh-cw';
	import IconTicket from '~icons/lucide/ticket';
	import IconWarning from '~icons/lucide/triangle-alert';
	import SeoHead from '#lib/SeoHead.svelte';
	import { contentLang, localeState } from '#lib/locale.svelte.js';
	import Emblem from '#lib/login/Emblem.svelte';
	import { destination, keepWay, lastWay, type Way } from '#lib/login/memory.js';
	import { problemOf } from '#lib/login/problems.js';
	import { targetOf } from '#lib/login/target.js';
	import { m } from '#lib/paraglide/messages.js';
	import { OPEN_NEEDS } from '#lib/pricing/needs.js';
	import { PRIMARY, QUIET } from '#lib/profile/buttons.js';
	import { telegramInitData } from '#lib/telegram.js';
	import { copyText } from '#lib/toast.svelte.js';
	import { viewer } from '#lib/viewer.svelte.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	// The page is prerendered, so its address is read in the browser only.
	let params = $state.raw(new URLSearchParams());
	let next = $state('/');
	let last = $state<Way | null>(null);
	/** Opened as an app in Telegram, which can say by itself who is there. */
	let inTelegram = $state(false);

	const lang = $derived(contentLang(localeState.value));
	const target = $derived(targetOf(next, lang));
	const problem = $derived(problemOf(params.get('error')));
	const requestId = $derived(params.get('rid') ?? '');
	const botLink = $derived(`https://t.me/${data.bot}?start=login`);
	const nextQuery = $derived(`?next=${encodeURIComponent(next)}`);

	/** How often the page looks for a sign-in that happens in Telegram: about two minutes. */
	const LOOKS = 40;
	let phase = $state<'idle' | 'looking' | 'late'>('idle');
	let looks = 0;
	let timer: ReturnType<typeof setTimeout> | undefined;
	/** Bumped on every start and stop, so an answer still in flight knows it is stale. */
	let generation = 0;
	/** Who was signed in before; somebody who changes the account waits for the other one. */
	let before: string | undefined;

	function stop() {
		generation++;
		clearTimeout(timer);
		phase = 'idle';
	}

	function look(after: number) {
		const run = ++generation;
		clearTimeout(timer);
		timer = setTimeout(async () => {
			// A request that fails is not a failed sign-in: the store keeps what it knew.
			await viewer.refresh();
			if (run !== generation) return;
			if (viewer.user && viewer.user.sub !== before) {
				stop();
				await goto(next, { refreshAll: true });
			} else if (++looks >= LOOKS) phase = 'late';
			else look(looks < 10 ? 2000 : 4000);
		}, after);
	}

	function start(after = 2000) {
		if (phase === 'idle') before = viewer.user?.sub;
		looks = 0;
		phase = 'looking';
		look(after);
	}

	function openBot() {
		keepWay('telegram');
		start();
	}

	onMount(() => {
		params = new URLSearchParams(window.location.search);
		next = destination(params);
		if (params.has('error')) keepWay(null);
		last = lastWay();
		inTelegram = Boolean(telegramInitData());
		document.cookie = `mn-next=${encodeURIComponent(next)}; path=/; max-age=600; SameSite=Lax`;
		void viewer.ensure();
		// Back from the Telegram app: look right away, without extending the time limit.
		const onVisible = () => {
			if (phase !== 'idle' && document.visibilityState === 'visible') look(0);
		};
		document.addEventListener('visibilitychange', onVisible);
		return () => {
			document.removeEventListener('visibilitychange', onVisible);
			stop();
		};
	});

	const unfold = $derived({ duration: prefersReducedMotion.current ? 0 : 220 });

	const providerBase =
		'btn flex h-auto min-h-11 gap-3 rounded-full px-5 py-2 text-center text-[0.9375rem] font-bold leading-[1.25] shadow-none transition-[border-color,filter,scale] duration-150 active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55';
	const telegramButton =
		'border-transparent bg-[#1b78a8] text-white hover:border-transparent hover:bg-[#1b78a8] hover:text-white hover:brightness-110';
	const googleButton =
		'border-line bg-page text-strong hover:border-accent hover:bg-page hover:text-strong';
	const termsLink = 'text-ink underline underline-offset-2 hover:text-accent';
</script>

{#snippet lastTime(way: Way)}
	{#if last === way}
		<span
			class="absolute top-0 right-5 inline-flex items-center gap-[0.3rem] rounded-full bg-strong px-[0.55rem] py-[0.1rem] text-xs font-bold text-card [transform:translateY(-50%)] motion-safe:animate-[login-rise_200ms_ease-out_both]"
		>
			<IconHistory aria-hidden="true" /> {m.loginLastTime()}</span
		>
	{/if}
{/snippet}

{#key localeState.value}
	<SeoHead title={m.loginTitle()} description={m.loginLead()} path="/login" />
	<main
		class="@container mx-auto w-full max-w-page px-[var(--page-gutter)] pt-[var(--page-top)] pb-[var(--page-bottom)]"
	>
		<div
			class="@max-[21rem]:-mx-[0.375rem] @max-[21rem]:px-[0.875rem] @max-[21rem]:py-4 @min-[44rem]:grid-cols-[minmax(0,0.95fr)_minmax(0,1fr)] @min-[44rem]:grid-rows-[auto_1fr] @min-[44rem]:gap-x-14 @min-[44rem]:bg-[linear-gradient(to_right,var(--bg-2)_calc(48.7%_-_0.5rem),var(--card)_calc(48.7%_-_0.5rem))] @min-[44rem]:p-8 grid gap-6 rounded-card border border-line bg-card p-5"
		>
			<header class="flex items-center gap-4">
				<Emblem
					mode={phase === 'looking' ? 'looking' : viewer.signedIn ? 'found' : 'still'}
					{target}
				/>
				<div class="min-w-0">
					<h1
						class="text-[clamp(1.5rem,1.2rem_+_1.6vw,2.1rem)] font-extrabold leading-[1.15] text-strong"
					>
						{m.loginTitle()}
					</h1>
					<p class="mt-1 min-h-[3em] leading-normal text-muted">
						{#if target}
							{m.loginThen()} <strong class="text-strong">{target.name}</strong>
						{:else}
							{m.loginLead()}
						{/if}
					</p>
				</div>
			</header>

			<div
				class="@min-[44rem]:col-start-2 @min-[44rem]:row-[1/span_2] grid min-w-0 content-start gap-[1.125rem]"
			>
				{#if problem && phase === 'idle'}
					<div
						class="grid grid-cols-[1.25rem_1fr] gap-3 rounded-card border border-[color:color-mix(in_oklab,var(--color-error)_45%,var(--line))] bg-[color-mix(in_oklab,var(--color-error)_9%,var(--card))] px-4 py-[0.875rem] text-sm leading-normal"
						role="alert"
					>
						<IconWarning
							class="size-5 text-[color:light-dark(color-mix(in_oklab,var(--color-error)_82%,black),color-mix(in_oklab,var(--color-error)_60%,white))]"
							aria-hidden="true"
						/>
						<div class="min-w-0">
							<p class="font-bold text-strong">{problem.title()}</p>
							<p>{problem.help()}</p>
							{#if requestId}<p class="text-xs">{m.loginRef({ id: requestId })}</p>{/if}
						</div>
					</div>
				{/if}

				{#if viewer.user}
					<section
						class="grid justify-items-start gap-1 rounded-card bg-accent-soft p-4 [overflow-wrap:anywhere]"
						aria-labelledby="known-title"
					>
						<h2 id="known-title" class="font-extrabold text-strong">{m.loginKnown()}</h2>
						<p>
							{m.loginKnownAs({
								name: viewer.user.name,
								provider: viewer.user.provider === 'telegram' ? 'Telegram' : 'Google'
							})}
						</p>
						<a class={[PRIMARY, 'mt-[0.625rem]']} href={target ? next : '/profile'}>
							{m.homeTaskOpen({ name: target?.name ?? m.navProfile() })}
							<IconArrow class="size-4" aria-hidden="true" />
						</a>
					</section>
					<div>
						<h2 class="font-extrabold text-strong">{m.loginOther()}</h2>
						<p class="text-sm text-muted">{m.loginOtherNote()}</p>
					</div>
				{/if}

				<div
					class={[
						'relative rounded-card border border-line p-[0.875rem] transition-colors duration-200 motion-reduce:transition-none',
						phase !== 'idle' && 'border-accent'
					]}
				>
					{@render lastTime('telegram')}
					{#snippet telegram()}
						<svg class="size-5 shrink-0" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
							<path
								d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm5.894 8.221l-1.97 9.28c-.145.658-.537.818-1.084.508l-3-2.21-1.446 1.394c-.16.16-.295.295-.605.295-.042 0-.084 0-.126-.01l.21-3.051 5.56-5.023c.242-.213-.054-.328-.373-.115L6.765 13.08l-2.994-.924c-.651-.204-.666-.651.136-.968l11.708-4.514c.54-.203 1.01.122.84.953z"
							/>
						</svg>
						{phase === 'idle' ? m.loginTelegram() : m.loginAgain()}
					{/snippet}
					{#if inTelegram}
						<a class={[providerBase, telegramButton]} href="/auth/webapp{nextQuery}"
							>{@render telegram()}</a
						>
						<p class="mx-1 mt-[0.625rem] text-sm leading-normal text-muted">
							{m.loginTelegramInside()}
						</p>
					{:else}
						<a
							class={[providerBase, telegramButton]}
							href={botLink}
							target="_blank"
							rel="noopener noreferrer"
							onclick={openBot}
						>
							{@render telegram()}
						</a>
						{#if phase === 'idle'}
							<p class="mx-1 mt-[0.625rem] text-sm leading-normal text-muted">
								<strong class="block text-strong">{m.loginTelegramWhere()}</strong>
								{m.loginTelegramNote()}
							</p>
						{/if}
					{/if}

					{#if phase !== 'idle'}
						<div class="grid gap-[0.875rem] px-1 pt-4 pb-1" transition:slide={unfold}>
							<ol class="grid gap-[0.625rem] [counter-reset:step]">
								<li
									class="grid grid-cols-[1.75rem_1fr] items-start gap-[0.625rem] leading-7 text-ink [counter-increment:step] before:grid before:size-7 before:place-items-center before:rounded-full before:bg-accent-soft before:text-sm before:font-extrabold before:text-accent before:content-[counter(step)]"
								>
									{m.loginStepStart({ bot: `@${data.bot}` })}
								</li>
								<li
									class="grid grid-cols-[1.75rem_1fr] items-start gap-[0.625rem] leading-7 text-ink [counter-increment:step] before:grid before:size-7 before:place-items-center before:rounded-full before:bg-accent-soft before:text-sm before:font-extrabold before:text-accent before:content-[counter(step)]"
								>
									{m.loginStepOpen()}
								</li>
							</ol>
							<p class="flex items-baseline gap-[0.6rem] text-sm text-strong">
								{#if phase === 'looking'}<span
										class="size-[0.55rem] flex-none rounded-full bg-accent motion-safe:animate-[login-breathe_1.6s_ease-in-out_infinite_alternate]"
										aria-hidden="true"
									></span>{/if}
								{phase === 'looking' ? m.loginWatching() : m.loginNotYet()}
							</p>
							<div class="flex flex-wrap gap-2">
								{#if phase === 'late'}
									<button type="button" class={QUIET} onclick={() => start(0)}>
										<IconRefresh class="size-4" aria-hidden="true" />
										{m.loginCheck()}
									</button>
								{/if}
								<button type="button" class={QUIET} onclick={stop}>{m.loginCancel()}</button>
							</div>
							<p class="flex flex-wrap items-center gap-x-2 text-sm text-muted">
								{m.loginElsewhere()}
								<button
									type="button"
									class="inline-flex min-h-11 items-center gap-[0.4rem] text-left font-bold text-accent"
									onclick={() => copyText(botLink, m.docsLinkCopied(), m.toastCopyFailed())}
								>
									<IconCopy aria-hidden="true" />
									{m.loginCopyBot()}
								</button>
							</p>
						</div>
					{/if}
				</div>
				<p class="sr-only" role="status">
					{phase === 'looking' ? m.loginWatching() : phase === 'late' ? m.loginNotYet() : ''}
				</p>

				{#if data.google}
					<div
						class="relative rounded-card border border-line p-[0.875rem] transition-colors duration-200 motion-reduce:transition-none"
					>
						{@render lastTime('google')}
						<a
							class={[providerBase, googleButton]}
							href="/auth/google{nextQuery}"
							data-sveltekit-reload
							onclick={() => keepWay('google')}
						>
							<svg class="size-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
								<path
									fill="#4285F4"
									d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z"
								/>
								<path
									fill="#34A853"
									d="M12 23c2.97 0 5.46-.98 7.28-2.65l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z"
								/>
								<path
									fill="#FBBC05"
									d="M5.84 14.11a6.6 6.6 0 0 1 0-4.22V7.05H2.18a11 11 0 0 0 0 9.9l3.66-2.84z"
								/>
								<path
									fill="#EA4335"
									d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.05l3.66 2.84c.87-2.6 3.3-4.51 6.16-4.51z"
								/>
							</svg>
							{m.loginGoogle()}
						</a>
						<p class="mx-1 mt-[0.625rem] text-sm leading-normal text-muted">
							<strong class="block text-strong">{m.loginGoogleWhere()}</strong>
							{m.loginGoogleNote()}
						</p>
					</div>
				{:else}
					<p class="mx-1 mt-[0.625rem] text-sm leading-normal text-muted">
						{m.loginGoogleConfigured()}
					</p>
				{/if}

				<p class="grid grid-cols-[1.125rem_1fr] gap-[0.625rem] text-sm leading-normal">
					<IconLock class="h-[1.5em] w-[1.125rem] text-accent" aria-hidden="true" />
					{m.loginBenefitPassword()}
				</p>
				<p class="text-[0.8125rem] leading-[1.6] text-muted">
					{m.loginLegalPrefix()}
					<a class={termsLink} href="/legal/terms">{m.legalTerms()}</a>
					{m.loginLegalAnd()}
					<a class={termsLink} href="/legal/privacy">{m.loginLegalPrivacy()}</a
					>{m.loginLegalSuffix()}
					{m.loginLegalPurchases()}
					<a class={termsLink} href="/legal/withdrawal">{m.loginLegalWithdrawal()}</a>.
				</p>
			</div>

			<section class="@min-[44rem]:self-end border-t border-line pt-5" aria-labelledby="free-title">
				{#if target?.needsPass}
					<p
						class="mb-4 grid grid-cols-[1.125rem_1fr] gap-[0.625rem] text-sm leading-normal text-strong"
					>
						<IconTicket class="h-[1.5em] w-[1.125rem] text-accent" aria-hidden="true" />
						{m.loginNeedsPass({ name: target.name })}
					</p>
				{/if}
				<h2 id="free-title" class="font-extrabold text-strong">{m.loginWithout()}</h2>
				<ul class="mt-[0.625rem] grid gap-2">
					{#each OPEN_NEEDS as need (need.id)}
						<li>
							<a
								href={need.href}
								class="flex min-h-12 items-center gap-3 rounded-[0.875rem] border border-line bg-card py-2 pr-[0.875rem] pl-2 text-sm font-semibold leading-[1.3] text-strong transition-[border-color,scale] duration-150 hover:border-accent active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100"
							>
								<img
									src={need.tool?.image}
									alt=""
									width="32"
									height="32"
									loading="lazy"
									class="size-8 flex-none"
								/>
								{need.label()}
								<IconArrow class="ml-auto size-4 shrink-0 text-accent" aria-hidden="true" />
							</a>
						</li>
					{/each}
				</ul>
			</section>
		</div>
	</main>
{/key}

<style>
	@keyframes -global-login-rise {
		from {
			opacity: 0;
			transform: translateY(0);
		}
	}
	@keyframes -global-login-breathe {
		to {
			opacity: 0.35;
		}
	}
</style>
