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
	<p class={['verdict', good ? 'is-good' : 'is-bad']}>
		{#if good}<IconCheck class="size-4" aria-hidden="true" />{m.brandDo()}
		{:else}<IconX class="size-4" aria-hidden="true" />{m.brandDont()}{/if}
	</p>
{/snippet}

<section aria-labelledby="brand-rules">
	<h2 id="brand-rules">{m.brandRules()}</h2>
	<p class="lead">{m.brandRulesText()}</p>

	<div class="rules">
		<article {@attach revealing({ y: 12 })}>
			<h3>{m.brandRuleWordmark()}</h3>
			<p>{m.brandRuleWordmarkText()}</p>
			<div class="examples">
				<div>
					<span class="show" style:background-color={GROUND_COLOURS.dark}>
						<img src={watermarkSrc('wordmark', 'tight')} alt={m.brandAssetWordmark()} />
					</span>
					<span class="show" style:background-color={card.light}>
						<img src={watermarkSrc('wordmark-dark', 'tight')} alt={m.brandAssetWordmarkDark()} />
					</span>
					{@render verdict(true)}
				</div>
				<div>
					<span class="show" style:background-color={card.light}>
						<img src={watermarkSrc('wordmark', 'tight')} alt={m.brandAssetWordmark()} />
					</span>
					<span class="show" style:background-color={GROUND_COLOURS.dark}>
						<img src={watermarkSrc('wordmark-dark', 'tight')} alt={m.brandAssetWordmarkDark()} />
					</span>
					{@render verdict(false)}
				</div>
			</div>
		</article>

		<article {@attach revealing({ y: 12, delay: 40 })}>
			<h3>{m.brandRuleTheme()}</h3>
			<p>{m.brandRuleThemeText()}</p>
			<div class="examples">
				<div>
					<span class="show" style:background-color={page.dark} style:color={accent.dark}>
						<b>MilitärNews</b>
					</span>
					<span class="show" style:background-color={card.light} style:color={accent.light}>
						<b>MilitärNews</b>
					</span>
					{@render verdict(true)}
				</div>
				<div>
					<span class="show" style:background-color={card.light} style:color={accent.dark}>
						<b>MilitärNews</b>
					</span>
					<span class="show" style:background-color={page.dark} style:color={ink.light}>
						<b>MilitärNews</b>
					</span>
					{@render verdict(false)}
				</div>
			</div>
		</article>

		<article {@attach revealing({ y: 12 })}>
			<h3>{m.brandRuleTone()}</h3>
			<p>{m.brandRuleToneText()}</p>
			<div class="examples">
				<div>
					<span class="says">{m.brandRuleToneDo()}</span>
					{@render verdict(true)}
				</div>
				<div>
					<span class="says">{m.brandRuleToneDont()}</span>
					{@render verdict(false)}
				</div>
			</div>
		</article>

		<article {@attach revealing({ y: 12, delay: 40 })}>
			<h3>{m.brandRuleIcons()}</h3>
			<p>{m.brandRuleIconsText()}</p>
			<div class="examples">
				<div>
					<span class="says">
						<span class="pill">
							<IconMap class="size-4" aria-hidden="true" />{m.brandRuleIconsSample()}
						</span>
					</span>
					{@render verdict(true)}
				</div>
				<div>
					<span class="says">
						<span class="pill"><span aria-hidden="true">🗺️</span>{m.brandRuleIconsSample()}</span>
					</span>
					{@render verdict(false)}
				</div>
			</div>
		</article>

		<article class="whole" {@attach revealing({ y: 12 })}>
			<div>
				<h3>{m.brandRuleAdvert()}</h3>
				<p>{m.brandRuleAdvertText()}</p>
			</div>
			<div>
				<span class="says advert">
					<small>Anzeige</small>
					<b>{m.brandRuleAdvertSample()}</b>
				</span>
				{@render verdict(true)}
			</div>
		</article>
	</div>
</section>

<style>
	.rules {
		display: grid;
		gap: 0.9rem;
		margin-top: 1rem;
	}
	article {
		display: flex;
		min-width: 0;
		flex-direction: column;
		border: 1px solid var(--line);
		border-radius: 1.25rem;
		background: var(--card);
		padding: 1.15rem;
	}
	h3 {
		font-size: 1.05rem;
		font-weight: 800;
		color: var(--strong);
	}
	article p {
		margin-top: 0.25rem;
		font-size: 0.9rem;
		line-height: 1.5;
		color: var(--muted);
	}
	.examples {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.75rem;
		margin-top: auto;
		padding-top: 0.9rem;
	}
	.examples > div {
		display: flex;
		min-width: 0;
		flex-direction: column;
		gap: 0.4rem;
	}
	.show {
		display: grid;
		height: 3.6rem;
		place-items: center;
		border: 1px solid var(--line);
		border-radius: 0.8rem;
		padding-inline: 0.75rem;
		font-size: 1.1rem;
		forced-color-adjust: none;
	}
	.show img {
		width: min(100%, 9.5rem);
	}
	.says {
		display: flex;
		min-height: 5.5rem;
		flex: 1;
		align-items: center;
		justify-content: center;
		border: 1px solid var(--line);
		border-radius: 0.8rem;
		background: var(--bg);
		padding: 0.75rem;
		text-align: center;
		font-size: 0.9rem;
		line-height: 1.4;
	}
	.pill {
		display: inline-flex;
		align-items: center;
		gap: 0.45rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--card);
		padding: 0.5rem 1rem;
		font-weight: 700;
		color: var(--strong);
	}
	.advert {
		flex-direction: column;
		align-items: flex-start;
		gap: 0.3rem;
		text-align: left;
	}
	.advert small {
		border: 1px solid var(--muted);
		border-radius: 0.35rem;
		padding: 0.05rem 0.4rem;
		font-size: 0.72rem;
		font-weight: 700;
		color: var(--ink);
	}
	article .verdict {
		display: flex;
		align-items: center;
		gap: 0.35rem;
		margin: 0;
		font-size: 0.85rem;
		font-weight: 800;
		color: var(--ink);
	}
	.is-good :global(svg) {
		color: var(--color-success);
	}
	.is-bad :global(svg) {
		color: var(--color-error);
	}
	.whole > div:last-child {
		display: flex;
		flex-direction: column;
		gap: 0.4rem;
		margin-top: 0.9rem;
	}
	@media (min-width: 720px) {
		.rules {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
		.whole {
			display: grid;
			grid-column: 1 / -1;
			grid-template-columns: repeat(2, minmax(0, 1fr));
			align-items: center;
			gap: 1.5rem;
		}
		.whole > div:last-child {
			margin-top: 0;
		}
	}
</style>
