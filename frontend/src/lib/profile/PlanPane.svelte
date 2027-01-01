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
		/** The plan in the reader's words. */
		name: string;
		/** End of the pass in milliseconds. */
		exp: number;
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

<section class="plan" aria-labelledby="plan-title">
	<div class={['halves', plan === 'free' && 'is-single']}>
		<div class="half">
			<div class="state">
				{#if bought}
					<ProgressRing value={passShare(exp, now)} text={days} class="size-20" />
				{:else}
					<span class={['sign', staff && 'is-on']}>
						{#if staff}
							<IconShield class="size-8" aria-hidden="true" />
						{:else}
							<IconTicket class="size-8" aria-hidden="true" />
						{/if}
					</span>
				{/if}
				<div class="min-w-0">
					<h2 id="plan-title">{m.profilePlan()}</h2>
					<p class="name">
						{name}
						{#if plan === 'max'}
							<IconCrown class="size-6 text-[var(--accent)]" aria-hidden="true" />
						{/if}
					</p>
					<p class="text-[var(--muted)]">
						{#if bought}
							<strong>{m.profileTimeLeft({ time: left })}</strong>
							<span class="until">{m.profileActiveUntil()} {formatDate(exp)}</span>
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
				<p class="small">{bought ? m.pricingRenew() : m.profileNextPass()}</p>
			{/if}
		</div>

		{#if daily}
			<div class="half"><UsesToday {daily} {onfree} /></div>
		{:else if plan !== 'free'}
			<div class="half">
				<h3>{m.profileUnlimited()}</h3>
				<p class="endless"><IconInfinity aria-hidden="true" /></p>
				<p class="small">{m.profileNoLimit()}</p>
			</div>
		{/if}
	</div>

	{#if !opens}
		<div class="tools">
			<h3 id="free-title">{m.profileToolsOpen()}</h3>
			<ul class="open" aria-labelledby="free-title">
				{#each OPEN_NEEDS as { id, label, tool, href } (id)}
					<li>
						<a {href}>
							<img src={tool?.image} alt="" width="32" height="32" />
							<span>{label()}</span>
							<IconArrow class="size-4.5" aria-hidden="true" />
						</a>
					</li>
				{/each}
			</ul>
		</div>
	{/if}
	<div class="tools">
		<h3 id="tools-title">{opens ? m.profileToolsOpen() : m.profileToolsLocked()}</h3>
		<ul class="all" aria-labelledby="tools-title">
			{#each tools as tool (tool.id)}
				<li>
					<a href={opens ? tool.href : `/pricing?next=${encodeURIComponent(tool.href)}`}>
						<span class={['picture', !opens && 'is-shut']}>
							{#if tool.image}
								<img src={tool.image} alt="" width="40" height="40" />
							{:else if tool.icon}
								<tool.icon class="size-7" aria-hidden="true" />
							{/if}
							{#if !opens}
								<span class="shut"><IconLock class="size-3.5" aria-hidden="true" /></span>
							{/if}
						</span>
						{tool.text[lang].name}
					</a>
				</li>
			{/each}
		</ul>
	</div>
</section>

<style>
	.plan {
		overflow: hidden;
		border: 1px solid var(--line);
		border-radius: var(--card-radius);
		background: var(--card);
	}
	.halves {
		display: grid;
	}
	.half {
		min-width: 0;
		padding: 1.25rem;
	}
	.half + .half {
		border-top: 1px solid var(--line);
	}
	@media (width >= 48rem) {
		.halves:not(.is-single) {
			grid-template-columns: 1fr 1fr;
		}
		.half {
			padding: 1.5rem;
		}
		.half + .half {
			border-top: 0;
			border-left: 1px solid var(--line);
		}
	}
	.state {
		display: flex;
		align-items: center;
		gap: clamp(0.8rem, 3.5vw, 1.1rem);
		margin-bottom: 1.1rem;
	}
	.sign {
		display: grid;
		flex: none;
		place-items: center;
		width: 4.5rem;
		height: 4.5rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--bg-2);
		color: var(--muted);
	}
	.is-on {
		border-color: transparent;
		background: var(--accent-soft);
		color: var(--accent);
	}
	h2,
	h3 {
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--muted);
	}
	.name {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		font-size: clamp(1.3rem, 0.95rem + 1.9vw, 1.75rem);
		font-weight: 800;
		letter-spacing: -0.02em;
		line-height: 1.25;
		color: var(--strong);
	}
	strong {
		color: var(--ink);
	}
	.until {
		display: block;
	}
	.small {
		margin-top: 0.75rem;
		font-size: 0.875rem;
		color: var(--muted);
	}
	.endless {
		color: var(--accent);
	}
	.endless :global(svg) {
		width: 3.5rem;
		height: 3.5rem;
	}

	.tools {
		border-top: 1px solid var(--line);
		background: var(--bg-2);
		padding: 1rem 1.25rem 1.1rem;
	}
	ul {
		display: grid;
		gap: 0.4rem;
		margin-top: 0.5rem;
	}
	li a {
		display: grid;
		justify-items: center;
		gap: 0.35rem;
		border-radius: 0.9rem;
		padding: 0.6rem 0.25rem;
		font-size: 0.875rem;
		font-weight: 700;
		text-align: center;
		color: var(--strong);
		transition: background-color 150ms ease;
	}
	.all {
		grid-template-columns: repeat(3, minmax(0, 1fr));
	}
	.open a {
		grid-template-columns: auto 1fr auto;
		align-items: center;
		justify-items: start;
		gap: 0.75rem;
		border: 1px solid var(--line);
		background: var(--card);
		padding: 0.6rem 0.85rem;
		text-align: left;
	}
	.open :global(svg) {
		color: var(--accent);
		transition: transform 180ms cubic-bezier(0.22, 1, 0.36, 1);
	}
	.open a:hover {
		border-color: var(--accent);
	}
	.open a:hover :global(svg) {
		transform: translateX(3px);
	}
	@media (width >= 40rem) {
		.all {
			grid-template-columns: repeat(6, minmax(0, 1fr));
		}
	}
	@media (width >= 48rem) {
		.open {
			grid-template-columns: repeat(3, minmax(0, 1fr));
		}
	}
	li a:hover {
		background: var(--card);
	}
	.picture {
		position: relative;
		display: grid;
		place-items: center;
		width: 3rem;
		height: 3rem;
		transition: transform 180ms cubic-bezier(0.22, 1, 0.36, 1);
	}
	li a:hover .picture {
		transform: translateY(-3px);
	}
	.is-shut img {
		opacity: 0.55;
		filter: grayscale(1);
	}
	.shut {
		position: absolute;
		right: -0.25rem;
		bottom: -0.25rem;
		display: grid;
		place-items: center;
		width: 1.5rem;
		height: 1.5rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--card);
		color: var(--muted);
	}
	@media (prefers-reduced-motion: reduce) {
		.picture,
		.open :global(svg) {
			transition: none;
		}
	}
</style>
