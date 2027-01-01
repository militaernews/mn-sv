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

<div class="questions">
	{#each list as { id, question, answer } (id)}
		<details>
			<summary>
				<IconChevronDown class="turn size-4.5" aria-hidden="true" />
				{question}
			</summary>
			<p>{answer}</p>
		</details>
	{/each}
</div>

<style>
	.questions {
		interpolate-size: allow-keywords;
		border: 1px solid var(--line);
		border-radius: var(--card-radius);
		background: var(--card);
		padding: 0.25rem;
	}
	details + details {
		border-top: 1px solid var(--line);
	}
	summary {
		display: flex;
		align-items: center;
		gap: 0.65rem;
		min-height: 3rem;
		border-radius: 1.1rem;
		padding: 0.5rem 0.9rem;
		font-weight: 700;
		line-height: 1.35;
		color: var(--strong);
		cursor: pointer;
		list-style: none;
		transition: background-color 150ms ease;
	}
	summary::-webkit-details-marker {
		display: none;
	}
	summary:hover {
		background: var(--accent-soft);
	}
	summary:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: -2px;
	}
	summary :global(.turn) {
		flex: none;
		color: var(--accent);
		transition: rotate 200ms ease;
	}
	details:not([open]) summary :global(.turn) {
		rotate: -90deg;
	}
	details p {
		max-width: 65ch;
		padding: 0.1rem 1rem 1rem 2.7rem;
		line-height: 1.6;
		color: var(--ink);
	}
	@media (prefers-reduced-motion: no-preference) {
		details::details-content {
			block-size: 0;
			overflow: clip;
			transition:
				block-size 220ms cubic-bezier(0.22, 1, 0.36, 1),
				content-visibility 220ms allow-discrete;
		}
		details[open]::details-content {
			block-size: auto;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		summary,
		summary :global(.turn) {
			transition: none;
		}
	}
</style>
