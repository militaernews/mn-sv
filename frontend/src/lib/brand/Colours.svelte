<script lang="ts">
	/** The colours of the brand, one tap away from the clipboard in the format that is needed. */
	import IconCopy from '~icons/lucide/copy';
	import FilterChips from '#lib/FilterChips.svelte';
	import { inkOn } from '#lib/chart/colour.js';
	import { m } from '#lib/paraglide/messages.js';
	import { copyText } from '#lib/toast.svelte.js';
	import { COLOUR_FORMATS, SITE_COLOURS, written, type ColourFormat } from './palette.js';

	interface Tone {
		name: string;
		use: string;
		hex: string;
		token?: string;
	}

	let shelf = $state<'dark' | 'light' | 'wordmarks'>('dark');
	let format = $state<ColourFormat>('hex');

	const FORMAT_NAMES: Record<ColourFormat, () => string> = {
		hex: () => 'HEX',
		rgb: () => 'RGB',
		hsl: () => 'HSL',
		oklch: () => 'OKLCH',
		css: m.brandFormatCss
	};
	const tones = $derived<Tone[]>(
		shelf === 'wordmarks'
			? [
					{
						name: m.brandSwatchGreen(),
						use: m.brandAssetWordmark(),
						hex: '#00ff00'
					},
					{
						name: m.brandSwatchWhite(),
						use: m.brandAssetWordmarkWhite(),
						hex: '#ffffff'
					},
					{
						name: m.brandSwatchForest(),
						use: m.brandAssetWordmarkDark(),
						hex: '#0a7f5b'
					},
					{ name: m.brandSwatchInk(), use: m.brandAssetWordmarkDark(), hex: '#0b1d33' }
				]
			: SITE_COLOURS.map(({ name, use, token, ...hexes }) => ({
					name: name(),
					use: use(),
					token,
					hex: hexes[shelf as 'dark' | 'light']
				}))
	);

	const copy = (tone: Tone) => {
		const colour = written(tone.hex, format, tone.token);
		return copyText(colour, m.brandColourCopied({ colour }), m.toastCopyFailed());
	};
	const copyAll = () =>
		copyText(
			tones
				.map(({ token, hex }) => `${token}: ${written(hex, format === 'css' ? 'hex' : format)};`)
				.join('\n'),
			m.brandAllCopied({ count: tones.length }),
			m.toastCopyFailed()
		);
</script>

<section aria-labelledby="brand-colours">
	<h2 id="brand-colours">{m.brandColours()}</h2>
	<p class="lead">{m.brandColoursText()}</p>

	<div class="mt-3">
		<FilterChips
			options={[
				{ id: 'dark', label: m.brandThemeDark() },
				{ id: 'light', label: m.brandThemeLight() },
				{ id: 'wordmarks', label: m.brandGroupWordmarks() }
			]}
			bind:value={shelf}
			label={m.brandColours()}
		/>
	</div>
	<div class="mt-1">
		<FilterChips
			options={COLOUR_FORMATS.filter((id) => id !== 'css' || shelf !== 'wordmarks').map((id) => ({
				id,
				label: FORMAT_NAMES[id]()
			}))}
			bind:value={format}
			label={m.brandColourFormat()}
			small
		/>
	</div>

	<ul>
		{#each tones as tone (tone.name)}
			<li>
				<button type="button" onclick={() => copy(tone)}>
					<span
						class="paint"
						style:background-color={tone.hex}
						style:color={inkOn(tone.hex)}
						aria-hidden="true"
					>
						<IconCopy class="size-4" />
					</span>
					<b>{tone.name}</b>
					<code>{written(tone.hex, format, tone.token)}</code>
					<span class="use">{tone.use}</span>
				</button>
			</li>
		{/each}
	</ul>
	{#if shelf !== 'wordmarks'}
		<button type="button" class="every" onclick={copyAll}>
			<IconCopy class="size-4" aria-hidden="true" />{m.brandCopyAll()}
		</button>
	{/if}
</section>

<style>
	ul {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.7rem;
		margin-top: 0.8rem;
	}
	li button {
		display: grid;
		width: 100%;
		height: 100%;
		align-content: start;
		border: 1px solid var(--line);
		border-radius: 1.1rem;
		background: var(--card);
		padding: 0.4rem 0.4rem 0.7rem;
		text-align: left;
		transition:
			border-color 150ms ease,
			transform 150ms ease;
	}
	li button:hover {
		border-color: var(--accent);
		transform: translateY(-2px);
	}
	li button:active {
		transform: scale(0.97);
	}
	.paint {
		display: flex;
		height: 4.25rem;
		align-items: flex-end;
		justify-content: flex-end;
		border: 1px solid color-mix(in srgb, var(--muted) 35%, transparent);
		border-radius: 0.8rem;
		padding: 0.55rem;
		forced-color-adjust: none;
		transition: background-color 200ms ease;
	}
	.paint :global(svg) {
		opacity: 0.55;
		transition: opacity 150ms ease;
	}
	li button:hover .paint :global(svg),
	li button:focus-visible .paint :global(svg) {
		opacity: 1;
	}
	li b,
	li code,
	.use {
		padding-inline: 0.4rem;
	}
	li b {
		padding-top: 0.55rem;
		line-height: 1.3;
		color: var(--strong);
	}
	li code {
		border: 0;
		background: none;
		padding-block: 0.1rem;
		font-size: 0.8rem;
		overflow-wrap: anywhere;
		color: var(--ink);
	}
	.use {
		font-size: 0.8rem;
		line-height: 1.4;
		color: var(--muted);
	}
	.every {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.45rem;
		margin-top: 0.5rem;
		border-radius: 0.5rem;
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--accent);
	}
	.every:hover {
		text-decoration: underline;
		text-underline-offset: 0.2em;
	}
	li button:focus-visible,
	.every:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	@media (min-width: 640px) {
		ul {
			grid-template-columns: repeat(3, minmax(0, 1fr));
		}
	}
	@media (min-width: 900px) {
		ul {
			grid-template-columns: repeat(5, minmax(0, 1fr));
		}
	}
	@media (prefers-reduced-motion: reduce) {
		li button,
		.paint,
		.paint :global(svg) {
			transition: none;
		}
	}
</style>
