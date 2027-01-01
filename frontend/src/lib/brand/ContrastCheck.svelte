<script lang="ts">
	/** Whether a text can be read on a background, and what to take when it cannot. */
	import IconCheck from '~icons/lucide/check';
	import IconSwap from '~icons/lucide/arrow-down-up';
	import IconMap from '~icons/lucide/map';
	import IconX from '~icons/lucide/x';
	import { contrast } from '#lib/chart/colour.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import { adjusted, asRatio, brandColoursOn, ENOUGH } from './palette.js';
	import Swatches from './Swatches.svelte';

	let { text = $bindable(), on = $bindable() }: { text: string; on: string } = $props();

	const ratio = $derived(contrast(text, on));
	const shown = (value: number) => asRatio(value, localeState.value);
	const needs = $derived([
		{ limit: ENOUGH.large, says: m.brandNeedsLarge },
		{ limit: ENOUGH.text, says: m.brandNeedsText },
		{ limit: ENOUGH.textBest, says: m.brandNeedsBest }
	]);
	const closer = $derived(adjusted(text, on));
	const others = $derived(brandColoursOn(on, text).slice(0, 6));

	/** 1 to 21 on a scale where every doubling is equally wide. */
	const along = (value: number) => (Math.log(value) / Math.log(21)) * 100;
</script>

<section aria-labelledby="brand-contrast">
	<h2 id="brand-contrast">{m.brandContrast()}</h2>
	<p>{m.brandContrastText()}</p>

	<div
		class="mt-4 grid gap-5 rounded-[1.4rem] border border-line bg-card p-3 min-[720px]:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] min-[720px]:grid-rows-[auto_1fr] min-[720px]:gap-x-7 min-[720px]:p-4"
	>
		<div
			class="rounded-2xl border border-line p-5 transition-[background-color,color] duration-200 ease-[ease] [forced-color-adjust:none] motion-reduce:transition-none"
			style:background-color={on}
			style:color={text}
		>
			<p class="text-[1.75rem] leading-[1.2] font-extrabold">MilitärNews</p>
			<p class="mt-2 mb-[0.35rem] flex items-center gap-2 font-bold">
				<IconMap class="size-5 shrink-0" aria-hidden="true" />{m.brandTitle()}
			</p>
			<p>{m.brandText()}</p>
		</div>

		<div class="min-w-0 px-[0.35rem]">
			<div>
				<p class="text-[0.85rem] font-bold">{m.brandTextColour()}</p>
				<Swatches value={text} label={m.brandTextColour()} onpick={(hex) => (text = hex)} />
			</div>
			<button
				type="button"
				class="my-[0.4rem] inline-flex min-h-11 items-center gap-[0.45rem] rounded-lg text-sm font-bold text-accent hover:underline hover:underline-offset-[0.2em] focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-accent"
				onclick={() => ([text, on] = [on, text])}
			>
				<IconSwap class="size-4" aria-hidden="true" />{m.brandSwap()}
			</button>
			<div>
				<p class="text-[0.85rem] font-bold">{m.brandBackground()}</p>
				<Swatches value={on} label={m.brandBackground()} onpick={(hex) => (on = hex)} />
			</div>
		</div>

		<div
			class="min-w-0 px-[0.35rem] min-[720px]:col-start-2 min-[720px]:row-[1/span_2] min-[720px]:pt-3"
		>
			<p class="text-[1.4rem] leading-none font-bold tabular-nums text-muted" aria-live="polite">
				<b class="text-[3rem] font-extrabold tracking-[-0.02em] text-strong">{shown(ratio)}</b> : 1
			</p>
			<div
				class="relative mx-[0.6rem] mt-[0.9rem] mb-4 h-2 rounded-full bg-[color-mix(in_srgb,var(--muted)_30%,transparent)] [container-type:inline-size]"
				aria-hidden="true"
			>
				{#each needs as { limit } (limit)}
					<i
						class={[
							'absolute top-[-0.25rem] -ml-[1.5px] h-4 w-[3px] rounded-full',
							ratio >= limit ? 'bg-success' : 'bg-muted'
						]}
						style:left="{along(limit)}%"
					></i>
				{/each}
				<span
					class="absolute top-[-0.35rem] left-[-0.6rem] size-[1.2rem] rounded-full border-[3px] border-card bg-accent shadow-[0_0_0_1px_var(--accent)] transition-transform duration-[220ms] ease-out motion-reduce:transition-none"
					style:transform="translateX({along(ratio)}cqw)"
				></span>
			</div>
			<ul class="grid">
				{#each needs as { limit, says } (limit)}
					{const met = $derived(ratio >= limit)}
					<li
						class="flex items-center gap-[0.6rem] border-t border-line py-[0.6rem] text-[0.9rem] first:border-t-0"
					>
						{#if met}<IconCheck class="size-4.5 flex-none text-success" aria-hidden="true" />
						{:else}<IconX class="size-4.5 flex-none text-error" aria-hidden="true" />{/if}
						<span>{says({ limit: shown(limit) })}</span>
						<b class="ml-auto whitespace-nowrap text-strong"
							>{met ? m.brandEnough() : m.brandTooLittle()}</b
						>
					</li>
				{/each}
			</ul>

			{#if closer}
				<p class="mt-4 text-[0.85rem] font-bold">{m.brandCloser()}</p>
				<div class="mt-[0.4rem] flex flex-wrap gap-2">
					<button
						type="button"
						class="inline-flex min-h-11 items-center gap-2 rounded-full border border-line pr-[0.9rem] pl-[0.4rem] font-mono text-[0.85rem] transition-[border-color,transform] duration-150 ease-[ease] hover:border-accent active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-accent motion-reduce:transition-none"
						onclick={() => (text = closer)}
					>
						<i
							class="size-[1.9rem] rounded-full border border-[color-mix(in_srgb,var(--muted)_60%,transparent)] [forced-color-adjust:none]"
							style:background-color={closer}
						></i>{closer}
						<small class="whitespace-nowrap tabular-nums text-muted"
							>{shown(contrast(closer, on))} : 1</small
						>
					</button>
				</div>
			{/if}
			<p class="mt-4 text-[0.85rem] font-bold">{m.brandOthers()}</p>
			{#if others.length}
				<div class="mt-[0.4rem] flex flex-wrap gap-2">
					{#each others as hex (hex)}
						<button
							type="button"
							class="inline-flex min-h-11 items-center gap-2 rounded-full border border-line pr-[0.9rem] pl-[0.4rem] font-mono text-[0.85rem] transition-[border-color,transform] duration-150 ease-[ease] hover:border-accent active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-accent motion-reduce:transition-none"
							onclick={() => (text = hex)}
						>
							<i
								class="size-[1.9rem] rounded-full border border-[color-mix(in_srgb,var(--muted)_60%,transparent)] [forced-color-adjust:none]"
								style:background-color={hex}
							></i>{hex}
							<small class="whitespace-nowrap tabular-nums text-muted"
								>{shown(contrast(hex, on))} : 1</small
							>
						</button>
					{/each}
				</div>
			{:else}
				<p class="mt-[0.3rem] text-[0.9rem] text-muted">{m.brandOthersNone()}</p>
			{/if}
		</div>
	</div>
</section>
