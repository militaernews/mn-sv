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
	<p>{m.brandColoursText()}</p>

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

	<ul
		class="mt-[0.8rem] grid grid-cols-2 gap-[0.7rem] min-[640px]:grid-cols-3 min-[900px]:grid-cols-5"
	>
		{#each tones as tone (tone.name)}
			<li>
				<button
					type="button"
					class="group/paint grid h-full w-full content-start rounded-[1.1rem] border border-line bg-card px-[0.4rem] pt-[0.4rem] pb-[0.7rem] text-left transition-[border-color,translate,scale] duration-150 ease-[ease] hover:-translate-y-0.5 hover:border-accent active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-accent motion-reduce:transition-none"
					onclick={() => copy(tone)}
				>
					<span
						class="flex h-[4.25rem] items-end justify-end rounded-[0.8rem] border border-[color-mix(in_srgb,var(--muted)_35%,transparent)] p-[0.55rem] transition-colors duration-200 ease-[ease] [forced-color-adjust:none] motion-reduce:transition-none"
						style:background-color={tone.hex}
						style:color={inkOn(tone.hex)}
						aria-hidden="true"
					>
						<IconCopy
							class="size-4 opacity-55 transition-opacity duration-150 ease-[ease] group-hover/paint:opacity-100 group-focus-visible/paint:opacity-100 motion-reduce:transition-none"
						/>
					</span>
					<b class="px-[0.4rem] pt-[0.55rem] leading-[1.3] text-strong">{tone.name}</b>
					<code
						class="border-0 bg-transparent px-[0.4rem] py-[0.1rem] text-[0.8rem] [overflow-wrap:anywhere] text-ink"
						>{written(tone.hex, format, tone.token)}</code
					>
					<span class="px-[0.4rem] text-[0.8rem] leading-[1.4] text-muted">{tone.use}</span>
				</button>
			</li>
		{/each}
	</ul>
	{#if shelf !== 'wordmarks'}
		<button
			type="button"
			class="mt-2 inline-flex min-h-11 items-center gap-[0.45rem] rounded-lg text-sm font-bold text-accent hover:underline hover:underline-offset-[0.2em] focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-accent"
			onclick={copyAll}
		>
			<IconCopy class="size-4" aria-hidden="true" />{m.brandCopyAll()}
		</button>
	{/if}
</section>
