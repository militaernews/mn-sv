<script lang="ts">
	/** What is worth doing now, one thing at a time with the button that does it: first what the
	 *  account needs, then tools it can open that were not used lately. All of them share one
	 *  place, so looking at the next one moves nothing. */
	import { onMount, type Component } from 'svelte';
	import IconArrow from '~icons/lucide/arrow-right';
	import IconCalendar from '~icons/lucide/calendar-clock';
	import IconKey from '~icons/lucide/key-round';
	import IconOther from '~icons/lucide/refresh-cw';
	import IconSend from '~icons/lucide/send';
	import IconZap from '~icons/lucide/zap';
	import { contentLang, localeState } from '#lib/locale.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import { TOOL_NEEDS } from '#lib/pricing/needs.js';
	import { recentTools } from '#lib/recent.svelte.js';
	import { PRIMARY } from './buttons.js';
	import { endsIn, type StepId } from './steps.js';

	let {
		urgent,
		opens,
		wantsKey,
		limit,
		exp,
		onkey
	}: {
		urgent: StepId[];
		/** The account can use the tools. */
		opens: boolean;
		/** No AI key is linked. Known only after a moment, so it never comes first. */
		wantsKey: boolean;
		/** Uses a day. */
		limit: number;
		/** End of the pass in milliseconds. */
		exp: number;
		onkey: () => void;
	} = $props();

	interface Step {
		id: string;
		icon?: Component;
		image?: string;
		text: string;
		label: string;
		/** A page to open; without one the button adds a key. */
		href?: string;
	}

	const needed: Record<StepId, () => Omit<Step, 'id'>> = {
		limit: () => ({
			icon: IconZap,
			text: m.profileNextLimit({ limit }),
			label: m.profileSeePlans(),
			href: '/pricing'
		}),
		renew: () => ({
			icon: IconCalendar,
			text: m.profileNextRenew({ when: endsIn(exp, localeState.value) }),
			label: m.profileManagePlan(),
			href: '/pricing'
		}),
		telegram: () => ({
			icon: IconSend,
			text: m.pricingGoogle(),
			label: m.loginTelegram(),
			href: '/login?next=%2Fprofile'
		})
	};

	/** This browser has said which tools were used lately. */
	let looked = $state(false);
	onMount(() => {
		recentTools.ensureLoaded();
		looked = true;
	});

	const steps = $derived.by((): Step[] => {
		const first = urgent.map((id) => ({ id, ...needed[id]() }));
		if (!opens) return first;
		const [tool, ...others] = TOOL_NEEDS.flatMap((need) => {
			if (!need.tool || recentTools.ids.includes(need.tool.id)) return [];
			const { name } = need.tool.text[contentLang(localeState.value)];
			return {
				id: need.id,
				image: need.tool.image,
				text: m.profileNextTool({ wish: need.label(), tool: name }),
				label: m.homeTaskOpen({ name }),
				href: need.tool.href
			};
		});
		const key = { id: 'key', icon: IconKey, text: m.profileNextKey(), label: m.aiProviderAdd() };
		return [...first, ...(tool ? [tool] : []), ...(wantsKey ? [key] : []), ...others];
	});

	let turn = $state(0);
	/** Nothing yet while the first tip could still change. */
	const shown = $derived(looked || urgent.length ? turn % steps.length : -1);
</script>

{#if steps.length}
	<section class="next" aria-labelledby="next-title">
		<div class="head">
			<h2 id="next-title">{m.profileNext()}</h2>
			{#if steps.length > 1}
				<button type="button" class="other" onclick={() => turn++}>
					<IconOther
						class="size-4 transition-transform duration-300 motion-reduce:transition-none"
						style="rotate: {turn * 180}deg"
						aria-hidden="true"
					/>
					{m.profileNextOther()}
				</button>
			{/if}
		</div>
		<div class="places" aria-live="polite">
			{#each steps as { id, icon: Icon, image, text, label, href }, i (id)}
				<div class={['place', i === shown && 'is-shown']}>
					{#if Icon}
						<span class="sign"><Icon class="size-5" aria-hidden="true" /></span>
					{:else}
						<img src={image} alt="" width="44" height="44" />
					{/if}
					<p>{text}</p>
					{#if href}
						<a class={PRIMARY} {href}>
							{label}
							<IconArrow class="size-4.5" aria-hidden="true" />
						</a>
					{:else}
						<button type="button" class={PRIMARY} onclick={onkey}>{label}</button>
					{/if}
				</div>
			{/each}
		</div>
	</section>
{/if}

<style>
	.next {
		border: 1px solid color-mix(in srgb, var(--accent) 45%, var(--line));
		border-radius: 1.25rem;
		background: linear-gradient(100deg, var(--accent-soft), transparent 70%), var(--card);
		padding: 0.6rem 1.25rem 1.15rem;
	}
	.head {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		column-gap: 1rem;
		min-height: 2.75rem;
	}
	h2 {
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--muted);
	}
	.other {
		display: inline-flex;
		align-items: center;
		gap: 0.45rem;
		min-height: 2.75rem;
		margin-right: -0.6rem;
		border-radius: 999px;
		padding-inline: 0.6rem;
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--accent);
	}
	.other:hover {
		text-decoration: underline;
		text-underline-offset: 0.2em;
	}
	.places {
		display: grid;
	}
	.place {
		display: grid;
		grid-area: 1 / 1;
		grid-template-columns: auto 1fr;
		align-items: center;
		gap: 0.75rem 0.9rem;
		visibility: hidden;
		opacity: 0;
		transform: translateX(0.75rem);
	}
	.is-shown {
		visibility: visible;
		opacity: 1;
		transform: none;
		transition:
			opacity 220ms ease,
			transform 220ms cubic-bezier(0.22, 1, 0.36, 1);
	}
	.sign {
		display: grid;
		place-items: center;
		width: 2.75rem;
		height: 2.75rem;
		border-radius: 0.9rem;
		background: var(--accent);
		color: var(--accent-ink);
	}
	p {
		font-size: 1.0625rem;
		font-weight: 700;
		line-height: 1.45;
		text-wrap: pretty;
		color: var(--strong);
	}
	.place > :global(:last-child) {
		grid-column: 1 / -1;
	}
	@media (width >= 40rem) {
		.place {
			grid-template-columns: auto 1fr auto;
		}
		.place > :global(:last-child) {
			grid-column: auto;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.is-shown {
			transition: none;
		}
	}
</style>
