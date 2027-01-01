<script lang="ts">
	/** The usual questions about a pass. The answers state what the code does: the pass is
	 *  stored for the Telegram account that paid and runs 30 days from the payment. */
	import IconChevronDown from '~icons/lucide/chevron-down';
	import { m } from '#lib/paraglide/messages.js';

	const list = $derived([
		{ id: 'start', question: m.pricingQStart(), answer: m.pricingAStart() },
		{ id: 'renew', question: m.pricingQRenew(), answer: m.pricingARenew() },
		{ id: 'limit', question: m.pricingQLimit(), answer: m.pricingALimit() },
		{ id: 'stars', question: m.pricingQStars(), answer: m.pricingAStars() },
		{ id: 'gift', question: m.pricingQGift(), answer: m.pricingAGift() },
		{ id: 'invite', question: m.pricingQInvite(), answer: m.pricingAInvite() }
	]);
</script>

<div
	class="rounded-card border border-line bg-card p-1 [interpolate-size:allow-keywords] [&>details+details]:border-t [&>details+details]:border-line"
>
	{#each list as { id, question, answer } (id)}
		<details
			class="[&::details-content]:overflow-clip [&::details-content]:contain-layout [&:not([open])::details-content]:[block-size:0] motion-safe:[&::details-content]:[transition:block-size_220ms_cubic-bezier(0.22,1,0.36,1),content-visibility_220ms_allow-discrete]"
		>
			<summary
				class="group flex min-h-12 cursor-pointer list-none items-center gap-[0.65rem] rounded-[1.1rem] px-[0.9rem] py-2 font-bold leading-[1.35] text-strong transition-colors duration-150 hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent motion-reduce:transition-none [&::-webkit-details-marker]:hidden"
			>
				<IconChevronDown
					class="size-4.5 flex-none -rotate-90 text-accent transition-transform duration-200 group-open:rotate-0 motion-reduce:transition-none"
					aria-hidden="true"
				/>
				{question}
			</summary>
			<p class="max-w-[65ch] px-4 pt-[0.1rem] pb-4 pl-[2.7rem] leading-[1.6] text-ink">{answer}</p>
		</details>
	{/each}
</div>
