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

<fieldset class="grid grid-cols-[repeat(auto-fit,minmax(11rem,1fr))] gap-3 max-[32rem]:gap-2">
	<legend class="sr-only">{m.appearance()}</legend>
	{#each THEMES as theme (theme)}
		{const about = $derived(ABOUT[theme])}
		{const chosen = $derived(prefs.theme === theme)}
		<label
			class={[
				'group relative flex cursor-pointer flex-col overflow-hidden rounded-card border border-line bg-card transition-[border-color,box-shadow,scale] duration-200 hover:border-accent active:scale-[0.985] motion-reduce:active:scale-100 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-[3px] has-[:focus-visible]:outline-accent max-[32rem]:flex-row',
				chosen && 'border-accent shadow-[0_0_0_1px_var(--accent)]'
			]}
		>
			<input
				type="radio"
				name="theme"
				value={theme}
				class="sr-only"
				checked={prefs.theme === theme}
				onchange={(event) => choose(theme, event.currentTarget.closest('label')!)}
			/>
			<span
				class="flex h-[5.25rem] border-b border-line max-[32rem]:h-auto max-[32rem]:min-h-[4.75rem] max-[32rem]:w-[6.25rem] max-[32rem]:flex-none max-[32rem]:border-r max-[32rem]:border-b-0"
				aria-hidden="true"
			>
				{#each theme === 'system' ? ['light', 'dark'] : [theme] as shade (shade)}
					<span
						class={[
							'flex min-w-0 flex-1 flex-col gap-[0.35rem] bg-[var(--s-page)] px-[0.8rem] py-[0.7rem] max-[32rem]:px-2',
							shade === 'dark'
								? '[--s-page:#06142a] [--s-card:#0d2648] [--s-line:#1c3a63] [--s-text:#9be7ff] [--s-knob:#2ec5ff]'
								: '[--s-page:#eef5fb] [--s-card:#ffffff] [--s-line:#c9d9ea] [--s-text:#0c3a6b] [--s-knob:#0974ad]'
						]}
					>
						<i
							class="block h-[0.8rem] w-full rounded-full border border-[color:var(--s-line)] bg-[var(--s-card)]"
						></i>
						<i class="block h-[0.35rem] w-[70%] rounded-full bg-[var(--s-text)]"></i>
						<i class="block h-[0.35rem] w-[45%] rounded-full bg-[var(--s-text)] opacity-45"></i>
						<i class="mt-auto block h-[0.75rem] w-[1.9rem] rounded-full bg-[var(--s-knob)]"></i>
					</span>
				{/each}
			</span>
			<span
				class={[
					'flex gap-[0.65rem] px-[0.85rem] pt-3 pb-[0.85rem] transition-colors duration-200 max-[32rem]:items-center',
					chosen ? 'text-accent' : 'text-muted'
				]}
			>
				<about.icon class="size-5 shrink-0" aria-hidden="true" />
				<span>
					<strong class="block text-[0.95rem] font-extrabold text-strong">{about.name()}</strong>
					<small class="block text-[0.8125rem] leading-[1.35] text-muted">
						{about.hint()}
						{#if theme === 'system'}
							<b class="block font-bold text-ink"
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
