<script lang="ts">
	/** The written rules of the brand, each with an example. Nothing here that the style guide
	 *  does not say. */
	import IconCheck from '~icons/lucide/check';
	import IconMap from '~icons/lucide/map';
	import IconX from '~icons/lucide/x';
	import { watermarkSrc } from '#lib/brandWatermark.js';
	import { m } from '#lib/paraglide/messages.js';
	import { revealing } from '#lib/reveal.js';
	import { SITE_COLOURS } from './palette.js';
	import { GROUND_COLOURS } from './studio.svelte.js';

	const colour = (token: string) => SITE_COLOURS.find((entry) => entry.token === token)!;
	const [page, card, ink, accent] = ['--bg', '--card', '--ink', '--accent'].map(colour);
</script>

{#snippet verdict(good: boolean)}
	<p class="m-0 flex items-center gap-[0.35rem] text-[0.85rem] font-extrabold text-ink">
		{#if good}<IconCheck class="size-4 text-success" aria-hidden="true" />{m.brandDo()}
		{:else}<IconX class="size-4 text-error" aria-hidden="true" />{m.brandDont()}{/if}
	</p>
{/snippet}

<section aria-labelledby="brand-rules">
	<h2 id="brand-rules">{m.brandRules()}</h2>
	<p>{m.brandRulesText()}</p>

	<div class="mt-4 grid gap-[0.9rem] min-[720px]:grid-cols-2">
		<article
			class="flex min-w-0 flex-col rounded-[1.25rem] border border-line bg-card p-[1.15rem]"
			{@attach revealing({ y: 12 })}
		>
			<h3 class="text-[1.05rem] font-extrabold text-strong">{m.brandRuleWordmark()}</h3>
			<p class="mt-1 text-[0.9rem] leading-normal text-muted">{m.brandRuleWordmarkText()}</p>
			<div class="mt-auto grid grid-cols-2 gap-3 pt-[0.9rem]">
				<div class="flex min-w-0 flex-col gap-[0.4rem]">
					<span
						class="grid h-[3.6rem] place-items-center rounded-[0.8rem] border border-line px-3 text-[1.1rem] [forced-color-adjust:none] [&_img]:w-[min(100%,9.5rem)]"
						style:background-color={GROUND_COLOURS.dark}
					>
						<img src={watermarkSrc('wordmark', 'tight')} alt={m.brandAssetWordmark()} />
					</span>
					<span
						class="grid h-[3.6rem] place-items-center rounded-[0.8rem] border border-line px-3 text-[1.1rem] [forced-color-adjust:none] [&_img]:w-[min(100%,9.5rem)]"
						style:background-color={card.light}
					>
						<img src={watermarkSrc('wordmark-dark', 'tight')} alt={m.brandAssetWordmarkDark()} />
					</span>
					{@render verdict(true)}
				</div>
				<div class="flex min-w-0 flex-col gap-[0.4rem]">
					<span
						class="grid h-[3.6rem] place-items-center rounded-[0.8rem] border border-line px-3 text-[1.1rem] [forced-color-adjust:none] [&_img]:w-[min(100%,9.5rem)]"
						style:background-color={card.light}
					>
						<img src={watermarkSrc('wordmark', 'tight')} alt={m.brandAssetWordmark()} />
					</span>
					<span
						class="grid h-[3.6rem] place-items-center rounded-[0.8rem] border border-line px-3 text-[1.1rem] [forced-color-adjust:none] [&_img]:w-[min(100%,9.5rem)]"
						style:background-color={GROUND_COLOURS.dark}
					>
						<img src={watermarkSrc('wordmark-dark', 'tight')} alt={m.brandAssetWordmarkDark()} />
					</span>
					{@render verdict(false)}
				</div>
			</div>
		</article>

		<article
			class="flex min-w-0 flex-col rounded-[1.25rem] border border-line bg-card p-[1.15rem]"
			{@attach revealing({ y: 12, delay: 40 })}
		>
			<h3 class="text-[1.05rem] font-extrabold text-strong">{m.brandRuleTheme()}</h3>
			<p class="mt-1 text-[0.9rem] leading-normal text-muted">{m.brandRuleThemeText()}</p>
			<div class="mt-auto grid grid-cols-2 gap-3 pt-[0.9rem]">
				<div class="flex min-w-0 flex-col gap-[0.4rem]">
					<span
						class="grid h-[3.6rem] place-items-center rounded-[0.8rem] border border-line px-3 text-[1.1rem] [forced-color-adjust:none] [&_img]:w-[min(100%,9.5rem)]"
						style:background-color={page.dark}
						style:color={accent.dark}
					>
						<b>MilitärNews</b>
					</span>
					<span
						class="grid h-[3.6rem] place-items-center rounded-[0.8rem] border border-line px-3 text-[1.1rem] [forced-color-adjust:none] [&_img]:w-[min(100%,9.5rem)]"
						style:background-color={card.light}
						style:color={accent.light}
					>
						<b>MilitärNews</b>
					</span>
					{@render verdict(true)}
				</div>
				<div class="flex min-w-0 flex-col gap-[0.4rem]">
					<span
						class="grid h-[3.6rem] place-items-center rounded-[0.8rem] border border-line px-3 text-[1.1rem] [forced-color-adjust:none] [&_img]:w-[min(100%,9.5rem)]"
						style:background-color={card.light}
						style:color={accent.dark}
					>
						<b>MilitärNews</b>
					</span>
					<span
						class="grid h-[3.6rem] place-items-center rounded-[0.8rem] border border-line px-3 text-[1.1rem] [forced-color-adjust:none] [&_img]:w-[min(100%,9.5rem)]"
						style:background-color={page.dark}
						style:color={ink.light}
					>
						<b>MilitärNews</b>
					</span>
					{@render verdict(false)}
				</div>
			</div>
		</article>

		<article
			class="flex min-w-0 flex-col rounded-[1.25rem] border border-line bg-card p-[1.15rem]"
			{@attach revealing({ y: 12 })}
		>
			<h3 class="text-[1.05rem] font-extrabold text-strong">{m.brandRuleTone()}</h3>
			<p class="mt-1 text-[0.9rem] leading-normal text-muted">{m.brandRuleToneText()}</p>
			<div class="mt-auto grid grid-cols-2 gap-3 pt-[0.9rem]">
				<div class="flex min-w-0 flex-col gap-[0.4rem]">
					<span
						class="flex min-h-[5.5rem] flex-1 items-center justify-center rounded-[0.8rem] border border-line bg-page p-3 text-center text-[0.9rem] leading-[1.4]"
						>{m.brandRuleToneDo()}</span
					>
					{@render verdict(true)}
				</div>
				<div class="flex min-w-0 flex-col gap-[0.4rem]">
					<span
						class="flex min-h-[5.5rem] flex-1 items-center justify-center rounded-[0.8rem] border border-line bg-page p-3 text-center text-[0.9rem] leading-[1.4]"
						>{m.brandRuleToneDont()}</span
					>
					{@render verdict(false)}
				</div>
			</div>
		</article>

		<article
			class="flex min-w-0 flex-col rounded-[1.25rem] border border-line bg-card p-[1.15rem]"
			{@attach revealing({ y: 12, delay: 40 })}
		>
			<h3 class="text-[1.05rem] font-extrabold text-strong">{m.brandRuleIcons()}</h3>
			<p class="mt-1 text-[0.9rem] leading-normal text-muted">{m.brandRuleIconsText()}</p>
			<div class="mt-auto grid grid-cols-2 gap-3 pt-[0.9rem]">
				<div class="flex min-w-0 flex-col gap-[0.4rem]">
					<span
						class="flex min-h-[5.5rem] flex-1 items-center justify-center rounded-[0.8rem] border border-line bg-page p-3 text-center text-[0.9rem] leading-[1.4]"
					>
						<span
							class="inline-flex items-center gap-[0.45rem] rounded-full border border-line bg-card px-4 py-2 font-bold text-strong"
						>
							<IconMap class="size-4" aria-hidden="true" />{m.brandRuleIconsSample()}
						</span>
					</span>
					{@render verdict(true)}
				</div>
				<div class="flex min-w-0 flex-col gap-[0.4rem]">
					<span
						class="flex min-h-[5.5rem] flex-1 items-center justify-center rounded-[0.8rem] border border-line bg-page p-3 text-center text-[0.9rem] leading-[1.4]"
					>
						<span
							class="inline-flex items-center gap-[0.45rem] rounded-full border border-line bg-card px-4 py-2 font-bold text-strong"
							><span aria-hidden="true">🗺️</span>{m.brandRuleIconsSample()}</span
						>
					</span>
					{@render verdict(false)}
				</div>
			</div>
		</article>

		<article
			class="flex min-w-0 flex-col rounded-[1.25rem] border border-line bg-card p-[1.15rem] min-[720px]:col-span-full min-[720px]:grid min-[720px]:grid-cols-2 min-[720px]:items-center min-[720px]:gap-6"
			{@attach revealing({ y: 12 })}
		>
			<div>
				<h3 class="text-[1.05rem] font-extrabold text-strong">{m.brandRuleAdvert()}</h3>
				<p class="mt-1 text-[0.9rem] leading-normal text-muted">{m.brandRuleAdvertText()}</p>
			</div>
			<div class="mt-[0.9rem] flex min-w-0 flex-col gap-[0.4rem] min-[720px]:mt-0">
				<span
					class="flex min-h-[5.5rem] flex-1 flex-col items-start justify-center gap-[0.3rem] rounded-[0.8rem] border border-line bg-page p-3 text-left text-[0.9rem] leading-[1.4]"
				>
					<small
						class="rounded-[0.35rem] border border-muted px-[0.4rem] py-[0.05rem] text-[0.72rem] font-bold text-ink"
						>Anzeige</small
					>
					<b>{m.brandRuleAdvertSample()}</b>
				</span>
				{@render verdict(true)}
			</div>
		</article>
	</div>
</section>
