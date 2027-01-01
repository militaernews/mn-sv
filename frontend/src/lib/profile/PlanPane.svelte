<script lang="ts">
	/** What the account may do right now: the pass and how long it lasts, what is left of the
	 *  daily limit, and the tools it opens. */
	import IconArrow from '~icons/lucide/arrow-right';
	import IconCrown from '~icons/lucide/crown';
	import IconInfinity from '~icons/lucide/infinity';
	import IconLock from '~icons/lucide/lock';
	import IconShield from '~icons/lucide/shield';
	import IconTicket from '~icons/lucide/ticket';
	import { formatDate } from '#lib/date.js';
	import { formatDuration, type DailyLimit } from '#lib/limits.js';
	import { contentLang, localeState } from '#lib/locale.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import { OPEN_NEEDS, TOOL_NEEDS } from '#lib/pricing/needs.js';
	import { daysLeft } from '#lib/pricing/planFit.js';
	import ProgressRing from '#lib/ProgressRing.svelte';
	import { rightsFor } from '#lib/rights.js';
	import { PRIMARY, QUIET } from './buttons.js';
	import { passShare } from './steps.js';
	import UsesToday from './UsesToday.svelte';

	let {
		plan,
		name,
		exp,
		daily,
		onfree
	}: {
		plan: string;
		/** The plan in the reader's words. */ name: string;
		/** End of the pass in milliseconds. */ exp: number;
		daily: DailyLimit | null;
		onfree: () => void;
	} = $props();

	const staff = $derived(plan === 'admin' || plan === 'editor');
	const bought = $derived(plan === 'pro' || plan === 'max');
	const opens = $derived(rightsFor(plan).has('apps'));
	const lang = $derived(contentLang(localeState.value));
	const tools = TOOL_NEEDS.flatMap(({ tool }) => tool ?? []);

	let now = $state(Date.now());
	$effect(() => {
		const tick = setInterval(() => (now = Date.now()), 30_000);
		return () => clearInterval(tick);
	});
	const days = $derived(daysLeft(exp, now));
	/** Never more than the days in the ring. */
	const left = $derived(formatDuration(Math.min(exp - now, days * 86_400_000), localeState.value));
</script>

<section
	class="overflow-hidden rounded-card border border-line bg-card"
	aria-labelledby="plan-title"
>
	<div class={['grid', plan !== 'free' && 'md:grid-cols-2']}>
		<div class="min-w-0 p-5 md:p-6">
			<div class="mb-[1.1rem] flex items-center gap-[clamp(0.8rem,3.5vw,1.1rem)]">
				{#if bought}
					<ProgressRing value={passShare(exp, now)} text={days} class="size-20" />
				{:else}
					<span
						class={[
							'grid size-[4.5rem] flex-none place-items-center rounded-full border',
							staff
								? 'border-transparent bg-accent-soft text-accent'
								: 'border-line bg-page-2 text-muted'
						]}
					>
						{#if staff}
							<IconShield class="size-8" aria-hidden="true" />
						{:else}
							<IconTicket class="size-8" aria-hidden="true" />
						{/if}
					</span>
				{/if}
				<div class="min-w-0">
					<h2 id="plan-title" class="text-sm font-bold text-muted">{m.profilePlan()}</h2>
					<p
						class="flex items-center gap-2 text-[clamp(1.3rem,0.95rem_+_1.9vw,1.75rem)] font-extrabold leading-[1.25] tracking-[-0.02em] text-strong"
					>
						{name}
						{#if plan === 'max'}
							<IconCrown class="size-6 text-accent" aria-hidden="true" />
						{/if}
					</p>
					<p class="text-muted">
						{#if bought}
							<strong class="text-ink">{m.profileTimeLeft({ time: left })}</strong>
							<span class="block">{m.profileActiveUntil()} {formatDate(exp)}</span>
						{:else}
							{staff ? m.profileStaffText() : m.profileFreeText()}
						{/if}
					</p>
				</div>
			</div>
			{#if !staff}
				<a href="/pricing" class={bought ? QUIET : PRIMARY}>
					{bought ? m.profileManagePlan() : m.profileSeePlans()}
				</a>
			{/if}
			{#if !staff}
				<p class="mt-3 text-sm text-muted">{bought ? m.pricingRenew() : m.profileNextPass()}</p>
			{/if}
		</div>

		{#if daily}
			<div class="min-w-0 border-t border-line p-5 md:border-t-0 md:border-l md:p-6">
				<UsesToday {daily} {onfree} />
			</div>
		{:else if plan !== 'free'}
			<div class="min-w-0 border-t border-line p-5 md:border-t-0 md:border-l md:p-6">
				<h3 class="text-sm font-bold text-muted">{m.profileUnlimited()}</h3>
				<p class="text-accent"><IconInfinity class="size-14" aria-hidden="true" /></p>
				<p class="mt-3 text-sm text-muted">{m.profileNoLimit()}</p>
			</div>
		{/if}
	</div>

	{#if !opens}
		<div class="border-t border-line bg-page-2 px-5 pt-4 pb-[1.1rem]">
			<h3 id="free-title" class="text-sm font-bold text-muted">{m.profileToolsOpen()}</h3>
			<ul class="mt-2 grid gap-[0.4rem] md:grid-cols-3" aria-labelledby="free-title">
				{#each OPEN_NEEDS as { id, label, tool, href } (id)}
					<li>
						<a
							{href}
							class="grid grid-cols-[auto_1fr_auto] items-center justify-items-start gap-3 rounded-[0.9rem] border border-line bg-card px-[0.85rem] py-[0.6rem] text-left text-sm font-bold text-strong transition-colors hover:border-accent [&>svg]:text-accent [&>svg]:transition-transform [&>svg]:duration-200 [&>svg]:ease-[cubic-bezier(0.22,1,0.36,1)] [&>svg]:motion-reduce:transition-none hover:[&>svg]:translate-x-[3px] hover:[&>svg]:motion-reduce:translate-x-0"
						>
							<img src={tool?.image} alt="" width="32" height="32" />
							<span>{label()}</span>
							<IconArrow class="size-4.5" aria-hidden="true" />
						</a>
					</li>
				{/each}
			</ul>
		</div>
	{/if}
	<div class="border-t border-line bg-page-2 px-5 pt-4 pb-[1.1rem]">
		<h3 id="tools-title" class="text-sm font-bold text-muted">
			{opens ? m.profileToolsOpen() : m.profileToolsLocked()}
		</h3>
		<ul class="mt-2 grid grid-cols-3 gap-[0.4rem] sm:grid-cols-6" aria-labelledby="tools-title">
			{#each tools as tool (tool.id)}
				<li>
					<a
						href={opens ? tool.href : `/pricing?next=${encodeURIComponent(tool.href)}`}
						class="group grid justify-items-center gap-[0.35rem] rounded-[0.9rem] px-1 py-[0.6rem] text-center text-sm font-bold text-strong transition-colors hover:bg-card"
					>
						<span
							class="relative grid size-12 place-items-center transition-transform duration-[180ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-[3px] motion-reduce:transition-none motion-reduce:group-hover:translate-y-0"
						>
							{#if tool.image}
								<img
									src={tool.image}
									alt=""
									width="40"
									height="40"
									class={!opens ? 'opacity-55 grayscale' : undefined}
								/>
							{:else if tool.icon}
								<tool.icon class="size-7" aria-hidden="true" />
							{/if}
							{#if !opens}
								<span
									class="absolute -right-1 -bottom-1 grid size-6 place-items-center rounded-full border border-line bg-card text-muted"
								>
									<IconLock class="size-3.5" aria-hidden="true" />
								</span>
							{/if}
						</span>
						{tool.text[lang].name}
					</a>
				</li>
			{/each}
		</ul>
	</div>
</section>
