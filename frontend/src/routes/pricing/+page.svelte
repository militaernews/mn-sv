<script lang="ts">
	import { untrack } from 'svelte';
	import { refreshAll } from '$app/navigation';
	import { page } from '$app/state';
	import IconArrowRight from '~icons/lucide/arrow-right';
	import IconCheck from '~icons/lucide/check';
	import IconCopy from '~icons/lucide/copy';
	import IconLock from '~icons/lucide/lock-keyhole';
	import IconRotate from '~icons/lucide/rotate-ccw';
	import IconServer from '~icons/lucide/server';
	import IconUnlock from '~icons/lucide/lock-keyhole-open';
	import ProgressRing from '#lib/ProgressRing.svelte';
	import AccountNav from '#lib/AccountNav.svelte';
	import PageHeader from '#lib/PageHeader.svelte';
	import PageShell from '#lib/PageShell.svelte';
	import SeoHead from '#lib/SeoHead.svelte';
	import { formatDate } from '#lib/date.js';
	import { contentLang, localeState } from '#lib/locale.svelte.js';
	import { keepInUrl, openHref } from '#lib/navigate.js';
	import { m } from '#lib/paraglide/messages.js';
	import { PLANS, type PaidPlan, type Plan } from '#lib/plans.js';
	import PlanCard from '#lib/pricing/PlanCard.svelte';
	import PlanQuestions from '#lib/pricing/PlanQuestions.svelte';
	import PlanTable from '#lib/pricing/PlanTable.svelte';
	import { OPEN_NEEDS, needOfTool, shortNames } from '#lib/pricing/needs.js';
	import {
		NEED_IDS,
		daysLeft,
		fittingPlan,
		includes,
		missingIn,
		readWishes,
		type NeedId
	} from '#lib/pricing/planFit.js';
	import { projectForPath } from '#lib/projects.js';
	import { hasRole } from '#lib/rights.js';
	import { safeNext } from '#lib/safeNext.js';
	import { CONTACT, SUPPORT_USERNAME } from '#lib/site.js';
	import { isTelegram, openExternal } from '#lib/telegram.js';
	import { copyText, toasts } from '#lib/toast.svelte.js';
	import { viewer } from '#lib/viewer.svelte.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const lang = $derived(contentLang(localeState.value));
	// A paywalled tool sent the visitor here: showcase that tool, not a bare lock.
	const tool = $derived(data.next ? projectForPath(data.next) : undefined);
	const limit = $derived(data.dailyLimit);
	const most = $derived(limit * 2);
	const planName = (plan: string) => (plan === 'max' ? m.planMax() : m.planPro());

	/* What the visitor has. */
	const staff = $derived(data.role === 'admin' || data.role === 'editor');
	const level = $derived<Plan>(
		hasRole(data.role, 'max') ? 'max' : data.role === 'pro' ? 'pro' : 'free'
	);
	const left = $derived(daysLeft(data.exp));
	const inDays = $derived(
		new Intl.RelativeTimeFormat(localeState.value, { numeric: 'always' }).format(left, 'day')
	);

	/* What the visitor wants. Their first wish is the tool that sent them here. */
	const preset = untrack(() => needOfTool(tool?.id));
	const asked = untrack(() => readWishes(page.url.searchParams, most));
	let needs = $state<NeedId[]>(
		untrack(() => [...(page.url.searchParams.has('need') ? asked.needs : preset)])
	);
	let uses = $state(asked.uses);
	const wishes = $derived({ needs, uses });
	const total = $derived(needs.length + (uses === null ? 0 : 1));
	const fit = $derived(fittingPlan(wishes, limit));
	const enough = $derived(fit !== null && level !== 'free' && includes(level, fit));
	const buyable = $derived(fit !== null && fit !== 'free' && !enough ? fit : null);
	const open = $derived(OPEN_NEEDS.filter((need) => needs.includes(need.id)));

	$effect(() =>
		keepInUrl({
			need: [NEED_IDS.filter((id) => needs.includes(id)).join(), preset.join()],
			uses: [uses === null ? '' : String(uses), '']
		})
	);

	function covered(plan: PaidPlan) {
		if (!total) return null;
		const gap = missingIn(plan, wishes, limit);
		const names = [
			...shortNames(gap.needs),
			...(gap.uses ? [m.pricingOverLimit({ limit: String(limit) })] : [])
		];
		const list = new Intl.ListFormat(localeState.value).format(names);
		return {
			count: total - names.length,
			total,
			missing: list && m.pricingMissing({ plan: planName(plan), list })
		};
	}

	function startOver() {
		needs = [];
		uses = null;
	}

	/* Buying happens in the Telegram bot, which stores the pass for the account. The page asks
	   for it while the visitor is away, so nobody comes back to a lock they have paid for. */
	const buyLink = (plan: PaidPlan) => `https://t.me/MilitaerBot?start=buy_${plan}`;
	const target = $derived(data.next ? safeNext(data.next) : '/profile');
	const loginLink = $derived(
		`/login?next=${encodeURIComponent(data.next ? target : page.url.pathname)}`
	);
	let waiting = $state<PaidPlan | null>(null);
	let empty = $state(false);
	let late = $state(false);

	function buy(event: MouseEvent, plan: PaidPlan) {
		if (!staff) waiting = plan;
		empty = late = false;
		if (!isTelegram()) return;
		// The Mini App has its own way to open a chat; a new tab would leave Telegram.
		event.preventDefault();
		openExternal(buyLink(plan));
	}

	async function look() {
		const { role, exp } = data;
		await viewer.refresh();
		if (viewer.role === role && (viewer.expires ?? 0) <= exp) return false;
		waiting = null;
		await refreshAll();
		toasts.show(m.pricingActivated({ plan: planName(viewer.role) }), {
			duration: 12_000,
			action: {
				label: tool ? m.homeTaskOpen({ name: tool.text[lang].name }) : m.navProfile(),
				run: () => void openHref(target)
			}
		});
		return true;
	}

	$effect(() => {
		if (!waiting || data.provider !== 'telegram') return;
		let rounds = 0;
		const ask = () => {
			if (document.visibilityState === 'visible' && rounds++ < 60) void look();
		};
		const timer = setInterval(ask, 10_000);
		const patience = setTimeout(() => (late = true), 120_000);
		document.addEventListener('visibilitychange', ask);
		return () => {
			clearInterval(timer);
			clearTimeout(patience);
			document.removeEventListener('visibilitychange', ask);
		};
	});

	const copyLink = () => copyText(window.location.href, m.docsLinkCopied(), m.toastCopyFailed());
</script>

{#snippet answer()}
	<div class="verdict">
		<p role="status">
			{#if fit === null}
				<span class="text-[var(--muted)]">{m.pricingAnswerIdle()}</span>
			{:else if fit === 'free'}
				<strong>{m.pricingAnswerFree()}</strong>
			{:else if enough}
				<strong>{m.pricingAnswerHave()}</strong>
			{:else}
				<strong>{m.pricingAnswerPlan({ plan: planName(fit) })}</strong>
				{#if fit === 'max'}<small>{covered('pro')?.missing}</small>{/if}
			{/if}
		</p>
		{#if total}
			<button type="button" class="again" onclick={startOver}>
				<IconRotate class="size-4.5" aria-hidden="true" />
				<span class="sr-only">{m.pricingStartOver()}</span>
			</button>
		{/if}
		{#if buyable}
			<a
				class="cta lg:hidden"
				href={buyLink(buyable)}
				target="_blank"
				rel="noopener noreferrer"
				onclick={(event) => buy(event, buyable)}
			>
				<span class="sr-only">{m.pricingGet({ plan: planName(buyable) })}:</span>
				<span class="tg-star" aria-hidden="true"></span>
				{PLANS[buyable].stars}
			</a>
		{/if}
	</div>
{/snippet}

{#snippet progress(plan: PaidPlan)}
	{#if waiting === plan}
		<div class="waiting">
			{#if data.provider === 'telegram'}
				<p role="status">
					<span class="loading loading-xs loading-spinner" aria-hidden="true"></span>
					{empty ? m.pricingNotYet() : m.pricingWaiting()}
				</p>
				<button type="button" onclick={async () => (empty = !(await look()))}>
					{m.pricingCheckNow()}
				</button>
				{#if late}
					{const [before, after] = $derived(m.pricingStuck({ contact: '|' }).split('|'))}
					<p>{before}<a href={CONTACT}>@{SUPPORT_USERNAME}</a>{after}</p>
				{/if}
			{:else}
				<p role="status">
					{data.provider ? m.pricingGoogle() : m.pricingWaitingOut()}
				</p>
				<a href={loginLink}>{m.loginTelegram()}</a>
			{/if}
		</div>
	{/if}
{/snippet}

{#key localeState.value}
	<SeoHead title={m.plansTitle()} description={m.plansText()} path="/pricing" />
	<PageShell>
		<PageHeader title={m.plansTitle()} lead={m.plansText()}>
			{#if staff}
				<p class="mine mt-4"><IconCheck class="size-5" aria-hidden="true" /> {m.pricingRole()}</p>
			{:else if level !== 'free' && left}
				<p class="mine mt-4">
					<ProgressRing value={left / PLANS[level].days} text={left} class="size-11" />
					{m.pricingActiveUntil({
						plan: planName(level),
						date: formatDate(data.exp),
						when: inDays
					})}
				</p>
			{:else if !data.provider}
				<p class="mine is-plain mt-4">
					{m.pricingHavePass()}
					<a href={loginLink}>{m.navLogin()}</a>
				</p>
			{/if}
		</PageHeader>
		<AccountNav />

		{#if tool}
			<section class="door">
				{#if tool.image}
					<img src={tool.image} alt="" width="56" height="56" class="size-14 rounded-2xl" />
				{/if}
				<div class="min-w-0">
					<h2>{tool.text[lang].name}</h2>
					<p lang={lang === localeState.value ? undefined : lang}>{tool.text[lang].tagline}</p>
				</div>
				<ul lang={lang === localeState.value ? undefined : lang}>
					{#each tool.text[lang].features as feature (feature)}
						<li><IconCheck class="size-4" aria-hidden="true" /> {feature}</li>
					{/each}
				</ul>
				{#if level === 'free'}
					<p class="lock">
						<IconLock class="size-4.5 shrink-0" aria-hidden="true" />
						<span class="min-w-0">{m.pricingToolLocked({ tool: tool.text[lang].name })}</span>
					</p>
				{:else}
					<p class="lock is-open">
						<IconUnlock class="size-4.5 shrink-0" aria-hidden="true" />
						<span class="min-w-0">{m.pricingUnlocked({ tool: tool.text[lang].name })}</span>
						<a href={target}>
							{m.homeTaskOpen({ name: tool.text[lang].name })}
							<IconArrowRight class="size-4" aria-hidden="true" />
						</a>
					</p>
				{/if}
			</section>
		{:else if data.gated && level === 'free'}
			<p class="lock is-alone">
				<IconLock class="size-4.5 shrink-0" aria-hidden="true" />
				<span class="min-w-0">{m.pricingRequired()}</span>
			</p>
		{/if}

		<div class="layout">
			<section class="compare" aria-labelledby="wishes">
				<div class="head">
					<div>
						<h2 id="wishes">{m.homeTaskLabel()}</h2>
						<p>{m.pricingNeedText()}</p>
					</div>
					<button type="button" class="copy" onclick={copyLink}>
						<IconCopy class="size-4" aria-hidden="true" />
						{m.docsCopyLink()}
					</button>
				</div>
				<PlanTable bind:needs bind:uses {limit} {most} {fit} {lang} {answer} />
			</section>

			<div class="side">
				<div class="passes">
					<PlanCard
						plan="pro"
						text={m.pricingProText({ limit: String(limit) })}
						fits={fit === 'pro'}
						current={level === 'pro'}
						covered={covered('pro')}
						quiet={level !== 'free'}
						href={buyLink('pro')}
						onbuy={(event) => buy(event, 'pro')}
					>
						{#if !staff && level !== 'free'}
							<p class="hint">{level === 'max' ? m.pricingReplaces() : m.pricingRenew()}</p>
						{/if}
						{@render progress('pro')}
					</PlanCard>
					<PlanCard
						plan="max"
						text={m.pricingMaxText()}
						fits={fit === 'max'}
						current={!staff && level === 'max'}
						covered={covered('max')}
						quiet={level === 'max' || fit === 'pro' || fit === 'free'}
						href={buyLink('max')}
						onbuy={(event) => buy(event, 'max')}
					>
						{#if !staff && level !== 'free'}
							<p class="hint">{m.pricingRenew()}</p>
						{/if}
						{@render progress('max')}
					</PlanCard>
					{#if open.length}
						<div class={['free', fit === 'free' && 'is-fit']}>
							<h3>{m.pricingEveryone()}</h3>
							<ul>
								{#each open as need (need.id)}
									<li>
										<a href={need.href}>
											{need.label()}
											<IconArrowRight class="size-4 shrink-0" aria-hidden="true" />
										</a>
									</li>
								{/each}
							</ul>
						</div>
					{/if}
					<p class="small">
						<IconServer class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
						{m.pricingCostNote()}
					</p>
					<p class="small">
						{m.loginLegalPurchases()}
						<a href="/legal/withdrawal">{m.loginLegalWithdrawal()}</a>.
					</p>
				</div>
			</div>

			<section class="questions" aria-labelledby="questions">
				<div class="head">
					<h2 id="questions">{m.pricingQuestions()}</h2>
				</div>
				<PlanQuestions />
				<a class="guide" href="/docs/plans">
					{m.pricingGuide()}
					<IconArrowRight class="size-4" aria-hidden="true" />
				</a>
			</section>
		</div>
	</PageShell>
{/key}

<style>
	.mine {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		border: 1px solid color-mix(in srgb, var(--accent) 45%, transparent);
		border-radius: var(--card-radius);
		background: var(--accent-soft);
		padding: 0.6rem 1rem 0.6rem 0.75rem;
		font-weight: 700;
		color: var(--strong);
	}
	.mine.is-plain {
		gap: 0.4rem;
		border: 0;
		background: none;
		padding: 0;
		font-weight: 400;
		color: var(--muted);
	}
	.mine a,
	.small a,
	.waiting p a {
		font-weight: 700;
		text-decoration: underline;
		text-underline-offset: 3px;
		color: var(--accent);
	}
	.mine a {
		padding-block: 0.6rem;
	}

	.door {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		gap: 0.75rem 1rem;
		align-items: center;
		margin-top: 1.5rem;
		overflow: hidden;
		border: 1px solid var(--line);
		border-radius: var(--card-radius);
		background: var(--card);
		padding: 1.1rem 1.1rem 0;
	}
	.door h2 {
		font-size: 1.25rem;
		font-weight: 800;
		color: var(--strong);
	}
	.door ul {
		display: grid;
		grid-column: 1 / -1;
		gap: 0.4rem 1.5rem;
		font-size: 0.875rem;
		color: var(--muted);
	}
	.door li {
		display: flex;
		gap: 0.5rem;
	}
	.door li :global(svg) {
		flex: none;
		margin-top: 0.15rem;
		color: var(--accent);
	}
	.lock {
		display: flex;
		flex-wrap: wrap;
		grid-column: 1 / -1;
		align-items: center;
		gap: 0.5rem 0.6rem;
		min-width: 0;
		margin-inline: -1.1rem;
		background: var(--accent-soft);
		padding: 0.75rem 1.1rem;
		font-size: 0.9375rem;
		font-weight: 700;
		overflow-wrap: anywhere;
		color: var(--accent);
	}
	.lock > span {
		min-width: 0;
	}
	.lock.is-alone {
		margin: 1.5rem 0 0;
		border-radius: var(--card-radius);
	}
	.lock a {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		min-height: 2.75rem;
		margin-left: auto;
		border-radius: 999px;
		background: var(--accent);
		padding: 0.4rem 1.1rem;
		color: var(--accent-ink);
	}

	.layout {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1.75rem;
		margin-top: 2rem;
	}
	.head {
		display: flex;
		flex-wrap: wrap;
		align-items: end;
		justify-content: space-between;
		gap: 0.75rem 1.5rem;
		margin-bottom: 0.9rem;
	}
	.head h2 {
		font-size: 1.375rem;
		font-weight: 800;
		letter-spacing: -0.02em;
		color: var(--strong);
	}
	.head p {
		margin-top: 0.15rem;
		color: var(--muted);
	}
	.copy {
		display: none;
		align-items: center;
		gap: 0.5rem;
		min-height: 2.75rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--card);
		padding: 0.4rem 1rem;
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--muted);
		transition:
			border-color 150ms ease,
			color 150ms ease;
	}
	.copy:hover {
		border-color: var(--accent);
		color: var(--accent);
	}

	.verdict {
		display: flex;
		align-items: center;
		gap: 0.25rem;
	}
	.verdict p {
		flex: 1;
		min-width: 0;
		line-height: 1.3;
	}
	.verdict strong {
		display: block;
		font-weight: 800;
		color: var(--strong);
	}
	.verdict small {
		display: -webkit-box;
		overflow: hidden;
		font-size: 0.8125rem;
		color: var(--muted);
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
	}
	.again {
		display: grid;
		flex: none;
		place-items: center;
		width: 2.75rem;
		height: 2.75rem;
		border-radius: 999px;
		color: var(--muted);
		transition:
			background-color 150ms ease,
			color 150ms ease;
	}
	.again:hover {
		background: var(--accent-soft);
		color: var(--accent);
	}
	.cta {
		align-items: center;
		gap: 0.4rem;
		min-height: 2.75rem;
		border-radius: 999px;
		background: var(--accent);
		padding: 0.4rem 1rem;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
		color: var(--accent-ink);
	}

	.passes {
		display: grid;
		gap: 0.9rem;
	}
	.hint {
		margin-top: 0.5rem;
		font-size: 0.8125rem;
		line-height: 1.45;
		color: var(--muted);
	}
	.waiting {
		display: grid;
		gap: 0.6rem;
		margin-top: 0.75rem;
		border-top: 1px solid var(--line);
		padding-top: 0.75rem;
		font-size: 0.875rem;
		line-height: 1.45;
		color: var(--ink);
	}
	.waiting button,
	.waiting > a {
		display: grid;
		place-items: center;
		min-height: 2.75rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		font-weight: 700;
		color: var(--accent);
	}
	.waiting button:hover,
	.waiting > a:hover {
		border-color: var(--accent);
		background: var(--accent-soft);
	}
	.free {
		border: 1px solid var(--line);
		border-radius: var(--card-radius);
		background: var(--card);
		padding: 0.9rem 1.1rem 0.6rem;
	}
	.free.is-fit {
		border-color: var(--accent);
		box-shadow: 0 0 0 1px var(--accent);
	}
	.free h3 {
		font-weight: 800;
		color: var(--strong);
	}
	.free a {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		min-height: 2.75rem;
		font-size: 0.9375rem;
		font-weight: 700;
		line-height: 1.3;
		color: var(--accent);
	}
	.free a:hover {
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	.small {
		display: flex;
		gap: 0.5rem;
		font-size: 0.8125rem;
		line-height: 1.45;
		color: var(--muted);
	}
	.small:last-child {
		display: block;
	}
	.guide {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		min-height: 2.75rem;
		margin-top: 0.4rem;
		font-weight: 700;
		color: var(--accent);
	}
	.guide:hover {
		text-decoration: underline;
		text-underline-offset: 3px;
	}

	@media (max-width: 63.99rem) {
		.cta {
			display: inline-flex;
		}
	}
	@media (min-width: 40rem) {
		.door ul {
			grid-template-columns: 1fr 1fr;
		}
		.copy {
			display: inline-flex;
		}
		.passes {
			grid-template-columns: 1fr 1fr;
			align-items: start;
		}
	}
	@media (min-width: 64rem) {
		.layout {
			grid-template-columns: minmax(0, 1fr) 19.5rem;
			grid-template-rows: auto auto auto;
			column-gap: 1.5rem;
			row-gap: 0;
		}
		.compare {
			display: grid;
			grid-column: 1;
			grid-row: 1 / span 2;
			grid-template-rows: subgrid;
			min-width: 0;
		}
		.side {
			grid-column: 2;
			grid-row: 2 / span 2;
			min-width: 0;
		}
		.questions {
			grid-column: 1;
			grid-row: 3;
			min-width: 0;
			margin-top: 1.75rem;
		}
		.passes {
			position: sticky;
			top: calc(var(--site-header) + 1rem);
			grid-template-columns: minmax(0, 1fr);
		}
	}
	@media (min-width: 64rem) and (max-height: 44rem) {
		.passes {
			position: static;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.copy,
		.again {
			transition: none;
		}
	}
</style>
