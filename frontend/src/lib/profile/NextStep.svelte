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
		/** The account can use the tools. */ opens: boolean;
		/** No AI key is linked. Known only after a moment, so it never comes first. */
		wantsKey: boolean;
		/** Uses a day. */ limit: number;
		/** End of the pass in milliseconds. */ exp: number;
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
	<section
		class="rounded-[1.25rem] border border-[color:color-mix(in_srgb,var(--accent)_45%,var(--line))] [background:linear-gradient(100deg,var(--accent-soft),transparent_70%),var(--card)] px-5 pt-[0.6rem] pb-[1.15rem]"
		aria-labelledby="next-title"
	>
		<div class="flex min-h-11 flex-wrap items-center justify-between gap-x-4">
			<h2 id="next-title" class="text-sm font-bold text-muted">{m.profileNext()}</h2>
			{#if steps.length > 1}
				<button
					type="button"
					class="-mr-[0.6rem] inline-flex min-h-11 items-center gap-[0.45rem] rounded-full px-[0.6rem] text-sm font-bold text-accent hover:underline hover:underline-offset-[0.2em]"
					onclick={() => turn++}
				>
					<IconOther
						class="size-4 transition-transform duration-300 motion-reduce:transition-none"
						style="rotate: {turn * 180}deg"
						aria-hidden="true"
					/>
					{m.profileNextOther()}
				</button>
			{/if}
		</div>
		<div class="grid" aria-live="polite">
			{#each steps as { id, icon: Icon, image, text, label, href }, i (id)}
				<div
					class={[
						'grid grid-cols-[auto_1fr] items-center gap-x-[0.9rem] gap-y-3 row-start-1 col-start-1',
						'[&>:last-child]:col-span-full',
						'sm:grid-cols-[auto_1fr_auto] sm:[&>:last-child]:col-auto',
						i === shown
							? 'visible translate-x-0 opacity-100 [transition:opacity_220ms_ease,translate_220ms_cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none'
							: 'invisible translate-x-3 opacity-0'
					]}
				>
					{#if Icon}
						<span
							class="grid size-11 place-items-center rounded-[0.9rem] bg-accent text-accent-ink"
						>
							<Icon class="size-5" aria-hidden="true" />
						</span>
					{:else}
						<img src={image} alt="" width="44" height="44" />
					{/if}
					<p class="text-[1.0625rem] font-bold leading-[1.45] text-strong [text-wrap:pretty]">
						{text}
					</p>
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
