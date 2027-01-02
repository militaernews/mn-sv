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
	const link = 'font-bold text-accent underline underline-offset-[3px]';
</script>

{#snippet answer()}
	<div class="flex items-center gap-1">
		<p class="min-w-0 flex-1 leading-[1.3]" role="status">
			{#if fit === null}
				<span class="text-muted">{m.pricingAnswerIdle()}</span>
			{:else if fit === 'free'}
				<strong class="block font-extrabold text-strong">{m.pricingAnswerFree()}</strong>
			{:else if enough}
				<strong class="block font-extrabold text-strong">{m.pricingAnswerHave()}</strong>
			{:else}
				<strong class="block font-extrabold text-strong"
					>{m.pricingAnswerPlan({ plan: planName(fit) })}</strong
				>
				{#if fit === 'max'}<small class="line-clamp-2 overflow-hidden text-[0.8125rem] text-muted"
						>{covered('pro')?.missing}</small
					>{/if}
			{/if}
		</p>
		{#if total}
			<button
				type="button"
				class="grid size-11 flex-none place-items-center rounded-full text-muted transition-colors duration-150 hover:bg-accent-soft hover:text-accent motion-reduce:transition-none"
				onclick={startOver}
			>
				<IconRotate class="size-4.5" aria-hidden="true" />
				<span class="sr-only">{m.pricingStartOver()}</span>
			</button>
		{/if}
		{#if buyable}
			<a
				class="btn btn-primary h-auto min-h-11 gap-[0.4rem] rounded-full border-transparent px-4 text-base font-extrabold tabular-nums shadow-none lg:hidden"
				href={buyLink(buyable)}
				target="_blank"
				rel="noopener noreferrer"
				onclick={(event) => buy(event, buyable)}
			>
				<span class="sr-only">{m.pricingGet({ plan: planName(buyable) })}:</span>
				<span
					class="tg-star inline-block h-[1.07em] w-[1em] align-[-0.12em] bg-current [mask:url('/img/telegram-star.svg')_center/contain_no-repeat] [-webkit-mask:url('/img/telegram-star.svg')_center/contain_no-repeat]"
					aria-hidden="true"
				></span>
				{PLANS[buyable].stars}
			</a>
		{/if}
	</div>
{/snippet}

{#snippet progress(plan: PaidPlan)}
	{#if waiting === plan}
		<div class="mt-3 grid gap-[0.6rem] border-t border-line pt-3 text-sm leading-[1.45] text-ink">
			{#if data.provider === 'telegram'}
				<p role="status">
					<span class="loading loading-xs loading-spinner" aria-hidden="true"></span>
					{empty ? m.pricingNotYet() : m.pricingWaiting()}
				</p>
				<button
					type="button"
					class="grid min-h-11 place-items-center rounded-full border border-line font-bold text-accent hover:border-accent hover:bg-accent-soft"
					onclick={async () => (empty = !(await look()))}
				>
					{m.pricingCheckNow()}
				</button>
				{#if late}
					{const [before, after] = $derived(m.pricingStuck({ contact: '|' }).split('|'))}
					<p>{before}<a class={link} href={CONTACT}>@{SUPPORT_USERNAME}</a>{after}</p>
				{/if}
			{:else}
				<p role="status">
					{data.provider ? m.pricingGoogle() : m.pricingWaitingOut()}
				</p>
				<a
					class="grid min-h-11 place-items-center rounded-full border border-line font-bold text-accent hover:border-accent hover:bg-accent-soft"
					href={loginLink}>{m.loginTelegram()}</a
				>
			{/if}
		</div>
	{/if}
{/snippet}

{#key localeState.value}
	<SeoHead title={m.plansTitle()} description={m.plansText()} path="/pricing" />
	<PageShell>
		<PageHeader title={m.plansTitle()} lead={m.plansText()}>
			{#if staff}
				<p
					class="mt-4 flex items-center gap-3 rounded-card border border-[color:color-mix(in_srgb,var(--accent)_45%,transparent)] bg-accent-soft px-4 py-[0.6rem] pl-3 font-bold text-strong"
				>
					<IconCheck class="size-5" aria-hidden="true" />
					{m.pricingRole()}
				</p>
			{:else if level !== 'free' && left}
				<p
					class="mt-4 flex items-center gap-3 rounded-card border border-[color:color-mix(in_srgb,var(--accent)_45%,transparent)] bg-accent-soft px-4 py-[0.6rem] pl-3 font-bold text-strong"
				>
					<ProgressRing value={left / PLANS[level].days} text={left} class="size-11" />
					{m.pricingActiveUntil({
						plan: planName(level),
						date: formatDate(data.exp),
						when: inDays
					})}
				</p>
			{:else if !data.provider}
				<p class="mt-4 flex items-center gap-[0.4rem] font-normal text-muted">
					{m.pricingHavePass()}
					<a class={[link, 'py-[0.6rem]']} href={loginLink}>{m.navLogin()}</a>
				</p>
			{/if}
		</PageHeader>
		<AccountNav />

		{#if tool}
			<section
				class="mt-6 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-3 overflow-hidden rounded-card border border-line bg-card px-[1.1rem] pt-[1.1rem] pb-0"
			>
				{#if tool.image}
					<img
						src={tool.image}
						alt=""
						width="56"
						height="56"
						loading="eager"
						fetchpriority="high"
						class="size-14 rounded-2xl"
					/>
				{/if}
				<div class="min-w-0">
					<h2 class="text-xl font-extrabold text-strong">{tool.text[lang].name}</h2>
					<p lang={lang === localeState.value ? undefined : lang}>{tool.text[lang].tagline}</p>
				</div>
				<ul
					lang={lang === localeState.value ? undefined : lang}
					class="col-span-full grid gap-x-6 gap-y-[0.4rem] text-sm text-muted sm:grid-cols-2"
				>
					{#each tool.text[lang].features as feature (feature)}
						<li class="flex gap-2">
							<IconCheck class="mt-[0.15rem] size-4 flex-none text-accent" aria-hidden="true" />
							{feature}
						</li>
					{/each}
				</ul>
				{#if level === 'free'}
					<p
						class="col-span-full -mx-[1.1rem] flex min-w-0 flex-wrap items-center gap-x-[0.6rem] gap-y-2 bg-accent-soft px-[1.1rem] py-3 text-[0.9375rem] font-bold text-accent [overflow-wrap:anywhere]"
					>
						<IconLock class="size-4.5 shrink-0" aria-hidden="true" />
						<span class="min-w-0">{m.pricingToolLocked({ tool: tool.text[lang].name })}</span>
					</p>
				{:else}
					<p
						class="col-span-full -mx-[1.1rem] flex min-w-0 flex-wrap items-center gap-x-[0.6rem] gap-y-2 bg-accent-soft px-[1.1rem] py-3 text-[0.9375rem] font-bold text-accent [overflow-wrap:anywhere]"
					>
						<IconUnlock class="size-4.5 shrink-0" aria-hidden="true" />
						<span class="min-w-0">{m.pricingUnlocked({ tool: tool.text[lang].name })}</span>
						<a
							href={target}
							class="ml-auto inline-flex min-h-11 items-center gap-[0.4rem] rounded-full bg-accent px-[1.1rem] py-[0.4rem] text-accent-ink"
						>
							{m.homeTaskOpen({ name: tool.text[lang].name })}
							<IconArrowRight class="size-4" aria-hidden="true" />
						</a>
					</p>
				{/if}
			</section>
		{:else if data.gated && level === 'free'}
			<p
				class="mt-6 flex min-w-0 flex-wrap items-center gap-x-[0.6rem] gap-y-2 rounded-card bg-accent-soft px-[1.1rem] py-3 text-[0.9375rem] font-bold text-accent [overflow-wrap:anywhere]"
			>
				<IconLock class="size-4.5 shrink-0" aria-hidden="true" />
				<span class="min-w-0">{m.pricingRequired()}</span>
			</p>
		{/if}

		<div
			class="mt-8 grid grid-cols-[minmax(0,1fr)] gap-7 lg:grid-cols-[minmax(0,1fr)_19.5rem] lg:grid-rows-[auto_auto_auto] lg:gap-x-6 lg:gap-y-0"
		>
			<section
				class="lg:col-start-1 lg:row-[1/span_2] lg:grid lg:min-w-0 lg:grid-rows-subgrid"
				aria-labelledby="wishes"
			>
				<div class="mb-[0.9rem] flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
					<div>
						<h2 id="wishes" class="text-[1.375rem] font-extrabold tracking-[-0.02em] text-strong">
							{m.homeTaskLabel()}
						</h2>
						<p class="mt-[0.15rem] text-muted">{m.pricingNeedText()}</p>
					</div>
					<button
						type="button"
						class="hidden min-h-11 items-center gap-2 rounded-full border border-line bg-card px-4 py-[0.4rem] text-sm font-bold text-muted transition-colors duration-150 hover:border-accent hover:text-accent motion-reduce:transition-none sm:inline-flex"
						onclick={copyLink}
					>
						<IconCopy class="size-4" aria-hidden="true" />
						{m.docsCopyLink()}
					</button>
				</div>
				<PlanTable bind:needs bind:uses {limit} {most} {fit} {lang} {answer} />
			</section>

			<div class="min-w-0 lg:col-start-2 lg:row-[2/span_2]">
				<div
					class="grid gap-[0.9rem] sm:grid-cols-2 sm:items-start lg:sticky lg:top-[calc(var(--site-header)_+_1rem)] lg:grid-cols-[minmax(0,1fr)] lg:[@media(max-height:44rem)]:static"
				>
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
							<p class="mt-2 text-[0.8125rem] leading-[1.45] text-muted">
								{level === 'max' ? m.pricingReplaces() : m.pricingRenew()}
							</p>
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
							<p class="mt-2 text-[0.8125rem] leading-[1.45] text-muted">{m.pricingRenew()}</p>
						{/if}
						{@render progress('max')}
					</PlanCard>
					{#if open.length}
						<div
							class={[
								'rounded-card border border-line bg-card px-[1.1rem] pt-[0.9rem] pb-[0.6rem]',
								fit === 'free' && 'border-accent shadow-[0_0_0_1px_var(--accent)]'
							]}
						>
							<h3 class="font-extrabold text-strong">{m.pricingEveryone()}</h3>
							<ul>
								{#each open as need (need.id)}
									<li>
										<a
											href={need.href}
											class="flex min-h-11 items-center justify-between gap-3 text-[0.9375rem] font-bold leading-[1.3] text-accent hover:underline hover:underline-offset-[3px]"
										>
											{need.label()}
											<IconArrowRight class="size-4 shrink-0" aria-hidden="true" />
										</a>
									</li>
								{/each}
							</ul>
						</div>
					{/if}
					<p class="flex gap-2 text-[0.8125rem] leading-[1.45] text-muted">
						<IconServer class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
						{m.pricingCostNote()}
					</p>
					<p class="text-[0.8125rem] leading-[1.45] text-muted">
						{m.loginLegalPurchases()}
						<a class={link} href="/legal/withdrawal">{m.loginLegalWithdrawal()}</a>.
					</p>
				</div>
			</div>

			<section class="min-w-0 lg:col-start-1 lg:row-start-3 lg:mt-7" aria-labelledby="questions">
				<div class="mb-[0.9rem] flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
					<h2 id="questions" class="text-[1.375rem] font-extrabold tracking-[-0.02em] text-strong">
						{m.pricingQuestions()}
					</h2>
				</div>
				<PlanQuestions />
				<a
					class="mt-[0.4rem] inline-flex min-h-11 items-center gap-[0.4rem] font-bold text-accent hover:underline hover:underline-offset-[3px]"
					href="/docs/plans"
				>
					{m.pricingGuide()}
					<IconArrowRight class="size-4" aria-hidden="true" />
				</a>
			</section>
		</div>
	</PageShell>
{/key}
