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
</script>

{#snippet lastTime(way: Way)}
	{#if last === way}
		<span class="before"><IconHistory aria-hidden="true" /> {m.loginLastTime()}</span>
	{/if}
{/snippet}

{#key localeState.value}
	<SeoHead title={m.loginTitle()} description={m.loginLead()} path="/login" />
	<main class="login-page">
		<div class="sheet">
			<header class="intro">
				<Emblem
					mode={phase === 'looking' ? 'looking' : viewer.signedIn ? 'found' : 'still'}
					{target}
				/>
				<div class="min-w-0">
					<h1>{m.loginTitle()}</h1>
					<p>
						{#if target}
							{m.loginThen()} <strong>{target.name}</strong>
						{:else}
							{m.loginLead()}
						{/if}
					</p>
				</div>
			</header>

			<div class="ways">
				{#if problem && phase === 'idle'}
					<div class="problem" role="alert">
						<IconWarning aria-hidden="true" />
						<div class="min-w-0">
							<p class="font-bold text-[var(--strong)]">{problem.title()}</p>
							<p>{problem.help()}</p>
							{#if requestId}<p class="text-xs">{m.loginRef({ id: requestId })}</p>{/if}
						</div>
					</div>
				{/if}

				{#if viewer.user}
					<section class="known" aria-labelledby="known-title">
						<h2 id="known-title">{m.loginKnown()}</h2>
						<p>
							{m.loginKnownAs({
								name: viewer.user.name,
								provider: viewer.user.provider === 'telegram' ? 'Telegram' : 'Google'
							})}
						</p>
						<a class={PRIMARY} href={target ? next : '/profile'}>
							{m.homeTaskOpen({ name: target?.name ?? m.navProfile() })}
							<IconArrow class="size-4" aria-hidden="true" />
						</a>
					</section>
					<div class="other">
						<h2>{m.loginOther()}</h2>
						<p>{m.loginOtherNote()}</p>
					</div>
				{/if}

				<div class={['way', phase !== 'idle' && 'live']}>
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
						<a class="provider telegram mn-button" href="/auth/webapp{nextQuery}"
							>{@render telegram()}</a
						>
						<p class="note">{m.loginTelegramInside()}</p>
					{:else}
						<a
							class="provider telegram mn-button"
							href={botLink}
							target="_blank"
							rel="noopener noreferrer"
							onclick={openBot}
						>
							{@render telegram()}
						</a>
						{#if phase === 'idle'}
							<p class="note"><strong>{m.loginTelegramWhere()}</strong> {m.loginTelegramNote()}</p>
						{/if}
					{/if}

					{#if phase !== 'idle'}
						<div class="guide" transition:slide={unfold}>
							<ol>
								<li>{m.loginStepStart({ bot: `@${data.bot}` })}</li>
								<li>{m.loginStepOpen()}</li>
							</ol>
							<p class="state">
								{#if phase === 'looking'}<span class="dot" aria-hidden="true"></span>{/if}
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
							<p class="elsewhere">
								{m.loginElsewhere()}
								<button
									type="button"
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
					<div class="way">
						{@render lastTime('google')}
						<a
							class="provider google mn-button"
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
						<p class="note"><strong>{m.loginGoogleWhere()}</strong> {m.loginGoogleNote()}</p>
					</div>
				{:else}
					<p class="note">{m.loginGoogleConfigured()}</p>
				{/if}

				<p class="trust">
					<IconLock aria-hidden="true" />
					{m.loginBenefitPassword()}
				</p>
				<p class="terms">
					{m.loginLegalPrefix()}
					<a href="/legal/terms">{m.legalTerms()}</a>
					{m.loginLegalAnd()}
					<a href="/legal/privacy">{m.loginLegalPrivacy()}</a>{m.loginLegalSuffix()}
					{m.loginLegalPurchases()}
					<a href="/legal/withdrawal">{m.loginLegalWithdrawal()}</a>.
				</p>
			</div>

			<section class="free" aria-labelledby="free-title">
				{#if target?.needsPass}
					<p class="ticket">
						<IconTicket aria-hidden="true" />
						{m.loginNeedsPass({ name: target.name })}
					</p>
				{/if}
				<h2 id="free-title">{m.loginWithout()}</h2>
				<ul>
					{#each OPEN_NEEDS as need (need.id)}
						<li>
							<a href={need.href}>
								<img src={need.tool?.image} alt="" width="32" height="32" loading="lazy" />
								{need.label()}
								<IconArrow
									class="ml-auto size-4 shrink-0 text-[var(--accent)]"
									aria-hidden="true"
								/>
							</a>
						</li>
					{/each}
				</ul>
			</section>
		</div>
	</main>
{/key}

<style>
	.login-page {
		container-type: inline-size;
		width: 100%;
		max-width: var(--page-max);
		margin-inline: auto;
		padding: var(--page-top) var(--page-gutter) var(--page-bottom);
	}
	.sheet {
		display: grid;
		gap: 1.5rem;
		padding: 1.25rem;
		border: 1px solid var(--line);
		border-radius: var(--card-radius);
		background: var(--card);
	}
	.intro {
		display: flex;
		align-items: center;
		gap: 1rem;
	}
	h1 {
		font-size: clamp(1.5rem, 1.2rem + 1.6vw, 2.1rem);
		font-weight: 800;
		line-height: 1.15;
		color: var(--strong);
	}
	.intro p {
		/* Room for two lines: the page behind the sign-in is only known in the browser. */
		min-height: 3em;
		margin-top: 0.25rem;
		line-height: 1.5;
		color: var(--muted);
	}
	.intro strong {
		color: var(--strong);
	}

	.ways {
		display: grid;
		gap: 1.125rem;
		align-content: start;
		min-width: 0;
	}
	.way {
		position: relative;
		padding: 0.875rem;
		border: 1px solid var(--line);
		border-radius: var(--card-radius);
		transition: border-color 200ms ease;
	}
	.way.live {
		border-color: var(--accent);
	}
	.before {
		position: absolute;
		top: 0;
		right: 1.25rem;
		display: inline-flex;
		align-items: center;
		gap: 0.3rem;
		padding: 0.1rem 0.55rem;
		border-radius: 999px;
		background: var(--strong);
		color: var(--card);
		font-size: 0.75rem;
		font-weight: 700;
		transform: translateY(-50%);
		animation: rise 200ms ease-out both;
	}
	.provider {
		display: flex;
		gap: 0.75rem;
		padding: 0.5rem 1.25rem;
		font-size: 0.9375rem;
		line-height: 1.25;
		text-align: center;
		transition:
			transform 150ms ease,
			border-color 150ms ease,
			filter 150ms ease;
	}
	.provider:active {
		transform: scale(0.98);
	}
	.telegram {
		/* Telegram's blue, dark enough for white text. */
		border-color: transparent;
		background: #1b78a8;
		color: #fff;
	}
	.telegram:hover {
		border-color: transparent;
		filter: brightness(1.1);
		color: #fff;
	}
	.google {
		background: var(--bg);
		color: var(--strong);
	}
	.google:hover {
		border-color: var(--accent);
		color: var(--strong);
	}
	.note {
		margin: 0.625rem 0.25rem 0;
		font-size: 0.875rem;
		line-height: 1.5;
		color: var(--muted);
	}
	.note strong {
		display: block;
		color: var(--strong);
	}

	.guide {
		display: grid;
		gap: 0.875rem;
		padding: 1rem 0.25rem 0.25rem;
	}
	.guide ol {
		display: grid;
		gap: 0.625rem;
		counter-reset: step;
	}
	.guide li {
		display: grid;
		grid-template-columns: 1.75rem 1fr;
		gap: 0.625rem;
		align-items: start;
		line-height: 1.75rem;
		color: var(--ink);
		counter-increment: step;
	}
	.guide li::before {
		content: counter(step);
		display: grid;
		place-items: center;
		height: 1.75rem;
		border-radius: 50%;
		background: var(--accent-soft);
		color: var(--accent);
		font-size: 0.875rem;
		font-weight: 800;
	}
	.state {
		display: flex;
		align-items: baseline;
		gap: 0.6rem;
		font-size: 0.875rem;
		color: var(--strong);
	}
	.dot {
		flex: none;
		width: 0.55rem;
		height: 0.55rem;
		border-radius: 50%;
		background: var(--accent);
		animation: breathe 1.6s ease-in-out infinite alternate;
	}
	.elsewhere {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0 0.5rem;
		font-size: 0.875rem;
		color: var(--muted);
	}
	.elsewhere button {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.4rem;
		font-weight: 700;
		color: var(--accent);
		text-align: left;
	}

	.problem {
		display: grid;
		grid-template-columns: 1.25rem 1fr;
		gap: 0.75rem;
		padding: 0.875rem 1rem;
		border: 1px solid color-mix(in oklab, var(--color-error) 45%, var(--line));
		border-radius: var(--card-radius);
		background: color-mix(in oklab, var(--color-error) 9%, var(--card));
		font-size: 0.875rem;
		line-height: 1.5;
	}
	.problem > :global(svg) {
		width: 1.25rem;
		height: 1.25rem;
		color: light-dark(
			color-mix(in oklab, var(--color-error) 82%, black),
			color-mix(in oklab, var(--color-error) 60%, white)
		);
	}
	.known {
		display: grid;
		gap: 0.25rem;
		justify-items: start;
		padding: 1rem;
		border-radius: var(--card-radius);
		background: var(--accent-soft);
		overflow-wrap: anywhere;
	}
	.known :global(a) {
		margin-top: 0.625rem;
	}
	.known h2,
	.other h2,
	.free h2 {
		font-weight: 800;
		color: var(--strong);
	}
	.other p {
		font-size: 0.875rem;
		color: var(--muted);
	}

	.trust,
	.ticket {
		display: grid;
		grid-template-columns: 1.125rem 1fr;
		gap: 0.625rem;
		font-size: 0.875rem;
		line-height: 1.5;
	}
	.trust > :global(svg),
	.ticket > :global(svg) {
		width: 1.125rem;
		height: 1.5em;
		color: var(--accent);
	}
	.terms {
		font-size: 0.8125rem;
		line-height: 1.6;
		color: var(--muted);
	}
	.terms a {
		color: var(--ink);
		text-decoration: underline;
		text-underline-offset: 2px;
	}
	.terms a:hover {
		color: var(--accent);
	}

	.free {
		padding-top: 1.25rem;
		border-top: 1px solid var(--line);
	}
	.ticket {
		margin-bottom: 1rem;
		color: var(--strong);
	}
	.free ul {
		display: grid;
		gap: 0.5rem;
		margin-top: 0.625rem;
	}
	.free li a {
		display: flex;
		min-height: 3rem;
		align-items: center;
		gap: 0.75rem;
		padding: 0.5rem 0.875rem 0.5rem 0.5rem;
		border: 1px solid var(--line);
		border-radius: 0.875rem;
		background: var(--card);
		font-size: 0.875rem;
		font-weight: 600;
		line-height: 1.3;
		color: var(--strong);
		transition:
			border-color 150ms ease,
			transform 150ms ease;
	}
	.free li a:hover {
		border-color: var(--accent);
	}
	.free li a:active {
		transform: scale(0.98);
	}
	.free li img {
		width: 2rem;
		height: 2rem;
		flex: none;
	}

	@container (max-width: 21rem) {
		.sheet {
			margin-inline: -0.375rem;
			padding: 1rem 0.875rem;
		}
	}
	@container (min-width: 44rem) {
		.sheet {
			grid-template-columns: minmax(0, 0.95fr) minmax(0, 1fr);
			grid-template-rows: auto 1fr;
			column-gap: 3.5rem;
			padding: 2rem;
			background: linear-gradient(
				to right,
				var(--bg-2) calc(48.7% - 0.5rem),
				var(--card) calc(48.7% - 0.5rem)
			);
		}
		.intro {
			align-items: center;
		}
		.ways {
			grid-area: 1 / 2 / span 2;
		}
		.free {
			align-self: end;
		}
	}

	@keyframes rise {
		from {
			opacity: 0;
			transform: translateY(0);
		}
	}
	@keyframes breathe {
		to {
			opacity: 0.35;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.provider,
		.free li a,
		.way {
			transition: none;
		}
		.provider:active,
		.free li a:active {
			transform: none;
		}
		.before,
		.dot {
			animation: none;
		}
	}
</style>
