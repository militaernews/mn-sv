<script lang="ts">
	/** Light, dark or as the device says. The page itself is the preview: it changes at once. */
	import type { Component } from 'svelte';
	import IconMonitor from '~icons/lucide/monitor-smartphone';
	import IconMoon from '~icons/lucide/moon';
	import IconSun from '~icons/lucide/sun';
	import { m } from '#lib/paraglide/messages.js';
	import { isDark, prefs, setTheme, THEMES, type Theme } from '#lib/prefs.svelte.js';
	import { recolour } from './recolour.js';

	const ABOUT: Record<Theme, { icon: Component; name: () => string; hint: () => string }> = {
		system: { icon: IconMonitor, name: m.themeSystem, hint: m.themeSystemHint },
		light: { icon: IconSun, name: m.themeLight, hint: m.themeLightHint },
		dark: { icon: IconMoon, name: m.themeDark, hint: m.themeDarkHint }
	};

	function choose(theme: Theme, card: Element) {
		const dark = theme === 'dark' || (theme === 'system' && prefs.systemDark);
		// Same colours, only another reason for them: nothing to show.
		if (dark === isDark() && !prefs.telegram) return setTheme(theme);
		void recolour(card, () => setTheme(theme));
	}
</script>

<fieldset>
	<legend class="sr-only">{m.appearance()}</legend>
	{#each THEMES as theme (theme)}
		{const about = $derived(ABOUT[theme])}
		<label class={['look', prefs.theme === theme && 'is-on']}>
			<input
				type="radio"
				name="theme"
				value={theme}
				class="sr-only"
				checked={prefs.theme === theme}
				onchange={(event) => choose(theme, event.currentTarget.closest('.look')!)}
			/>
			<span class="scene" aria-hidden="true">
				{#each theme === 'system' ? ['light', 'dark'] : [theme] as shade (shade)}
					<span class={['sheet', `is-${shade}`]}>
						<i class="bar"></i><i class="line"></i><i class="line is-short"></i><i class="knob"></i>
					</span>
				{/each}
			</span>
			<span class="words">
				<about.icon class="size-5 shrink-0" aria-hidden="true" />
				<span>
					<strong>{about.name()}</strong>
					<small>
						{about.hint()}
						{#if theme === 'system'}
							<b
								>{m.settingsThemeNow({
									theme: prefs.systemDark ? m.themeDark() : m.themeLight()
								})}</b
							>
						{/if}
					</small>
				</span>
			</span>
		</label>
	{/each}
</fieldset>

<style>
	fieldset {
		display: grid;
		gap: 0.75rem;
		grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr));
	}
	.look {
		position: relative;
		display: flex;
		flex-direction: column;
		overflow: hidden;
		border: 1px solid var(--line);
		border-radius: var(--card-radius);
		background: var(--card);
		cursor: pointer;
		transition:
			border-color 180ms ease,
			box-shadow 180ms ease,
			transform 180ms ease;
	}
	.look:hover {
		border-color: var(--accent);
	}
	.look:active {
		transform: scale(0.985);
	}
	.look.is-on {
		border-color: var(--accent);
		box-shadow: 0 0 0 1px var(--accent);
	}
	.look:has(:focus-visible) {
		outline: 2px solid var(--accent);
		outline-offset: 3px;
	}
	.words {
		display: flex;
		gap: 0.65rem;
		padding: 0.75rem 0.85rem 0.85rem;
		color: var(--muted);
		transition: color 180ms ease;
	}
	.is-on .words {
		color: var(--accent);
	}
	strong {
		display: block;
		font-size: 0.95rem;
		font-weight: 800;
		color: var(--strong);
	}
	small {
		display: block;
		font-size: 0.8125rem;
		line-height: 1.35;
		color: var(--muted);
	}
	b {
		display: block;
		font-weight: 700;
		color: var(--ink);
	}

	/* A small page in the colours of the choice; those are fixed, whatever is active. */
	.scene {
		display: flex;
		height: 5.25rem;
		border-bottom: 1px solid var(--line);
	}
	.sheet {
		--s-page: #eef5fb;
		--s-card: #ffffff;
		--s-line: #c9d9ea;
		--s-text: #0c3a6b;
		--s-knob: #0974ad;
		display: flex;
		flex: 1;
		flex-direction: column;
		gap: 0.35rem;
		min-width: 0;
		background: var(--s-page);
		padding: 0.7rem 0.8rem;
	}
	.sheet.is-dark {
		--s-page: #06142a;
		--s-card: #0d2648;
		--s-line: #1c3a63;
		--s-text: #9be7ff;
		--s-knob: #2ec5ff;
	}
	.sheet i {
		display: block;
		border-radius: 999px;
	}
	.bar {
		width: 100%;
		height: 0.8rem;
		border: 1px solid var(--s-line);
		background: var(--s-card);
	}
	.line {
		width: 70%;
		height: 0.35rem;
		background: var(--s-text);
	}
	.line.is-short {
		width: 45%;
		opacity: 0.45;
	}
	.knob {
		width: 1.9rem;
		height: 0.75rem;
		margin-top: auto;
		background: var(--s-knob);
	}

	@media (width < 32rem) {
		fieldset {
			gap: 0.5rem;
		}
		.look {
			flex-direction: row;
		}
		.scene {
			flex: none;
			width: 6.25rem;
			height: auto;
			min-height: 4.75rem;
			border-right: 1px solid var(--line);
			border-bottom: 0;
		}
		.sheet {
			padding-inline: 0.5rem;
		}
		.words {
			align-items: center;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.look:active {
			transform: none;
		}
	}

	/* While the colours change, header and rail belong to the picture that opens. */
	:global(html[data-recolour] :is(.site-header, .site-rail)) {
		view-transition-name: none;
	}
	:global(html[data-recolour]::view-transition-old(root)),
	:global(html[data-recolour]::view-transition-new(root)) {
		animation: none;
		mix-blend-mode: normal;
	}
</style>
