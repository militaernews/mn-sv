<script lang="ts">
	/** The advert form in sections (link, texts, look, settings), so the wizard can show one
	 * step at a time and the editor all of them. */
	import { untrack } from 'svelte';
	import IconSparkles from '~icons/lucide/sparkles';
	import IconLink from '~icons/lucide/link';
	import IconLanguages from '~icons/lucide/languages';
	import IconPalette from '~icons/lucide/palette';
	import IconCalendarClock from '~icons/lucide/calendar-clock';
	import IconCircleAlert from '~icons/lucide/circle-alert';
	import SearchSelect from '#lib/SearchSelect.svelte';
	import {
		CATEGORIES,
		CATEGORY_ICONS,
		PLACEMENTS,
		PLACEMENT_ICONS,
		STYLE_PRESETS,
		hasAb,
		presetColours,
		presetOf,
		type Draft,
		type DraftErrors
	} from './adForm.js';
	import { t } from './i18n.js';

	type Section = 'link' | 'texts' | 'look' | 'settings';
	let {
		draft = $bindable(),
		sections = ['link', 'texts', 'look', 'settings'],
		errors = {}
	}: { draft: Draft; sections?: Section[]; errors?: DraftErrors } = $props();

	const show = (name: Section) => sections.includes(name);
	// The A/B variant fields stay folded until wanted (or until the draft has some).
	let abOpen = $state(untrack(() => hasAb(draft)));
	const capital = (key: string) => key[0].toUpperCase() + key.slice(1);
	const LANGS = [
		{ key: 'en', legend: 'englishText' },
		{ key: 'de', legend: 'germanText' },
		{ key: 'ab', legend: 'abVariant' }
	] as const;
	const PRESET_ICONS: Record<string, string> = {
		navy: '🌊',
		night: '🌙',
		paper: '📜',
		forest: '🌲',
		crimson: '🍷',
		mono: '⚫'
	};

	const variantOptions = $derived(
		(['card', 'banner', 'poster'] as const).map((value) => ({
			value,
			label: t(`variant${capital(value)}`),
			hint: t(`variant${capital(value)}Hint`),
			icon: { card: '🃏', banner: '➖', poster: '🖼️' }[value]
		}))
	);
	const presetOptions = $derived(
		STYLE_PRESETS.map((preset) => ({
			value: preset.key,
			label: t(`preset${capital(preset.key)}`),
			icon: PRESET_ICONS[preset.key],
			keywords: preset.key
		}))
	);
	const placementOptions = $derived(
		PLACEMENTS.map((value) => ({
			value,
			label: t(`placement${capital(value)}`),
			hint: t(`placement${capital(value)}Hint`),
			icon: PLACEMENT_ICONS[value],
			keywords: value
		}))
	);
	const categoryOptions = $derived(
		CATEGORIES.map((value) => ({
			value,
			label: t(`cat${capital(value)}`),
			icon: CATEGORY_ICONS[value],
			keywords: value
		}))
	);

	/** The message for a field's problem, or an empty string. */
	const problemOf = (field: string) => (errors[field] ? t(errors[field]) : '');

	/** Fill empty texts from a t.me link, so a first draft takes one click. */
	function suggest() {
		const name = draft.url.match(/t\.me\/([A-Za-z0-9_]+)/)?.[1] ?? '';
		draft.en.title ||= name ? `@${name}` : t('suggestTitle');
		draft.en.body ||= t('suggestBody');
		draft.en.cta ||= t('suggestCta');
	}
</script>

{#snippet heading(id: string, Icon: typeof IconLink, title: string, text: string)}
	<header class="mb-4 flex items-start gap-3">
		<span class="lf-badge" aria-hidden="true"><Icon class="size-4" /></span>
		<div>
			<h2 {id} class="text-base leading-tight font-extrabold text-[var(--strong)]">{title}</h2>
			<p class="mt-0.5 text-xs text-[var(--muted)]">{text}</p>
		</div>
	</header>
{/snippet}

{#snippet problem(id: string, text: string)}
	{#if text}
		<p {id} class="flex items-center gap-1 text-xs font-semibold text-error">
			<IconCircleAlert class="size-3.5 shrink-0" aria-hidden="true" />{text}
		</p>
	{/if}
{/snippet}

{#snippet textFields(key: 'en' | 'de' | 'ab', legend: string)}
	<fieldset class="group">
		<legend>{legend}</legend>
		<div class="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)_minmax(0,0.8fr)]">
			<label class="field">
				{t('titleLabel')}{key === 'en' ? ' *' : ''}
				<input
					class="input-lf"
					class:invalid={problemOf(`${key}.title`)}
					aria-invalid={Boolean(problemOf(`${key}.title`))}
					aria-describedby="lf-err-{key}-title"
					bind:value={draft[key].title}
					maxlength="60"
				/>
				{@render problem(`lf-err-${key}-title`, problemOf(`${key}.title`))}
			</label>
			<label class="field">
				{t('bodyLabel')}{key === 'en' ? ' *' : ''}
				<input
					class="input-lf"
					class:invalid={problemOf(`${key}.body`)}
					aria-invalid={Boolean(problemOf(`${key}.body`))}
					aria-describedby="lf-err-{key}-body"
					bind:value={draft[key].body}
					maxlength="200"
				/>
				{@render problem(`lf-err-${key}-body`, problemOf(`${key}.body`))}
			</label>
			<label class="field">
				{t('buttonLabel')}{key === 'en' ? ' *' : ''}
				<input
					class="input-lf"
					class:invalid={problemOf(`${key}.cta`)}
					aria-invalid={Boolean(problemOf(`${key}.cta`))}
					aria-describedby="lf-err-{key}-cta"
					bind:value={draft[key].cta}
					maxlength="30"
				/>
				{@render problem(`lf-err-${key}-cta`, problemOf(`${key}.cta`))}
			</label>
		</div>
	</fieldset>
{/snippet}

<div class="space-y-4">
	{#if show('link')}
		<section class="lf-panel" aria-labelledby="lf-sec-link">
			{@render heading('lf-sec-link', IconLink, t('sectionLink'), t('sectionLinkHint'))}
			<div class="grid gap-4 sm:grid-cols-2">
				<label class="field sm:col-span-2">
					{t('link')} *
					<input
						class="input-lf"
						class:invalid={problemOf('url')}
						type="url"
						inputmode="url"
						autocapitalize="off"
						aria-invalid={Boolean(problemOf('url'))}
						aria-describedby="lf-err-url"
						bind:value={draft.url}
					/>
					{@render problem('lf-err-url', problemOf('url'))}
				</label>
				<label class="field">
					{t('emoji')}
					<input class="input-lf" bind:value={draft.emoji} maxlength="8" />
				</label>
				<label class="field">
					{t('taskField')}
					<input
						class="input-lf"
						class:invalid={problemOf('taskChat')}
						aria-invalid={Boolean(problemOf('taskChat'))}
						aria-describedby="lf-err-taskChat"
						bind:value={draft.taskChat}
						placeholder="@channel"
					/>
					{@render problem('lf-err-taskChat', problemOf('taskChat'))}
					<small>{t('taskHint')}</small>
				</label>
				<label class="field sm:col-span-2">
					{t('videoField')}
					<input
						class="input-lf"
						class:invalid={problemOf('video')}
						type="url"
						aria-invalid={Boolean(problemOf('video'))}
						aria-describedby="lf-err-video"
						bind:value={draft.video}
						placeholder="https://t.me/channel/123"
					/>
					{@render problem('lf-err-video', problemOf('video'))}
					<small>{t('videoHint')}</small>
				</label>
				<div class="sm:col-span-2">
					<button
						type="button"
						class="btn btn-outline btn-sm min-h-11 rounded-full"
						onclick={suggest}
					>
						<IconSparkles class="size-4" aria-hidden="true" />
						{t('suggest')}
					</button>
				</div>
			</div>
		</section>
	{/if}

	{#if show('texts')}
		<section class="lf-panel" aria-labelledby="lf-sec-texts">
			{@render heading('lf-sec-texts', IconLanguages, t('sectionTexts'), t('sectionTextsHint'))}
			<div class="space-y-4">
				{#each LANGS.filter((lang) => lang.key !== 'ab') as lang (lang.key)}
					{@render textFields(lang.key, t(lang.legend))}
				{/each}

				<div class="rounded-2xl border border-dashed border-[var(--line)] p-3">
					<label class="check">
						<input type="checkbox" class="toggle toggle-sm" bind:checked={abOpen} />
						{t('abToggle')}
					</label>
					<p class="mt-1 text-xs text-[var(--muted)]">{t('abHint')}</p>
					{#if abOpen}
						<div class="mt-3">
							{@render textFields('ab', t('abVariant'))}
						</div>
					{/if}
				</div>
			</div>
		</section>
	{/if}

	{#if show('look')}
		<section class="lf-panel" aria-labelledby="lf-sec-look">
			{@render heading('lf-sec-look', IconPalette, t('sectionLook'), t('sectionLookHint'))}
			<div class="grid gap-4 sm:grid-cols-2">
				<div class="field">
					<label for="lf-variant">{t('variant')}</label>
					<SearchSelect
						id="lf-variant"
						label={t('variant')}
						options={variantOptions}
						clearable={false}
						bind:value={() => draft.variant, (value) => (draft.variant = value as Draft['variant'])}
					/>
				</div>
				<div class="field">
					<label for="lf-preset">{t('preset')}</label>
					<SearchSelect
						id="lf-preset"
						label={t('preset')}
						options={presetOptions}
						clearable={false}
						placeholder={t('presetCustom')}
						bind:value={
							() => presetOf(draft),
							(key) => {
								const colours = presetColours(key);
								if (colours) Object.assign(draft, colours);
							}
						}
					/>
				</div>
				<div class="grid grid-cols-3 gap-3 sm:col-span-2">
					<label class="field">
						{t('background')}
						<input class="colour" type="color" bind:value={draft.background} />
					</label>
					<label class="field">
						{t('textColor')}
						<input class="colour" type="color" bind:value={draft.color} />
					</label>
					<label class="field">
						{t('accent')}
						<input class="colour" type="color" bind:value={draft.accent} />
					</label>
				</div>
				<div class="field">
					<label for="lf-placements">{t('placements')}</label>
					<SearchSelect
						id="lf-placements"
						label={t('placements')}
						options={placementOptions}
						multiple
						placeholder={t('placementsAny')}
						bind:values={draft.placements}
					/>
				</div>
				<div class="field">
					<label for="lf-categories">{t('categories')}</label>
					<SearchSelect
						id="lf-categories"
						label={t('categories')}
						options={categoryOptions}
						multiple
						placeholder={t('categoriesPick')}
						bind:values={draft.categories}
					/>
				</div>
			</div>
		</section>
	{/if}

	{#if show('settings')}
		<section class="lf-panel" aria-labelledby="lf-sec-settings">
			{@render heading(
				'lf-sec-settings',
				IconCalendarClock,
				t('sectionSchedule'),
				t('sectionScheduleHint')
			)}
			<div class="grid gap-4 sm:grid-cols-2">
				<label class="field">
					{t('weightLabel')}
					<input
						class="input-lf"
						class:invalid={problemOf('weight')}
						type="number"
						min="1"
						max="10"
						aria-invalid={Boolean(problemOf('weight'))}
						aria-describedby="lf-err-weight"
						bind:value={draft.weight}
					/>
					{@render problem('lf-err-weight', problemOf('weight'))}
				</label>
				<div class="grid grid-cols-2 gap-3">
					<label class="field">
						{t('start')}
						<input
							class="input-lf"
							class:invalid={problemOf('start')}
							type="date"
							bind:value={draft.start}
						/>
					</label>
					<label class="field">
						{t('end')}
						<input
							class="input-lf"
							class:invalid={problemOf('end')}
							type="date"
							min={draft.start || undefined}
							aria-invalid={Boolean(problemOf('end'))}
							aria-describedby="lf-err-end"
							bind:value={draft.end}
						/>
						{@render problem('lf-err-end', problemOf('end'))}
					</label>
				</div>
				<label class="check">
					<input type="checkbox" class="toggle toggle-sm" bind:checked={draft.paused} />
					{t('startPaused')}
				</label>
				<label class="check">
					<input type="checkbox" class="toggle toggle-sm" bind:checked={draft.paid} />
					{t('paidCampaign')}
				</label>
				<p class="text-xs text-[var(--muted)] sm:col-span-2">
					{draft.paid ? t('paidHint') : t('freeHint')}
				</p>
			</div>
		</section>
	{/if}
</div>

<style>
	.lf-panel {
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--card);
		padding: 1.25rem;
		box-shadow: 0 1px 2px rgb(0 0 0 / 0.04);
	}
	.lf-badge {
		display: grid;
		width: 2.25rem;
		height: 2.25rem;
		flex-shrink: 0;
		place-items: center;
		border-radius: 999px;
		background: var(--accent-soft);
		color: var(--accent);
	}
	.field {
		display: flex;
		flex-direction: column;
		gap: 0.3rem;
		font-size: 0.75rem;
		font-weight: 600;
		color: var(--muted);
	}
	.field small {
		font-weight: 400;
	}
	.input-lf {
		height: 2.75rem;
		width: 100%;
		border-radius: 0.75rem;
		border: 1px solid var(--line);
		background: var(--bg-2);
		padding: 0 0.8rem;
		/* 16px keeps mobile browsers from zooming on focus. */
		font-size: 1rem;
		font-weight: 400;
		color: var(--ink);
	}
	.input-lf.invalid {
		border-color: var(--color-error, #d2544a);
	}
	.input-lf:focus-visible,
	.colour:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 1px;
	}
	.colour {
		height: 2.75rem;
		width: 100%;
		cursor: pointer;
		border-radius: 0.75rem;
		border: 1px solid var(--line);
		background: var(--bg-2);
		padding: 0.25rem;
	}
	.group {
		border: 1px solid var(--line);
		border-radius: 1rem;
		padding: 0.75rem 1rem 1rem;
	}
	.group legend {
		padding: 0 0.35rem;
		font-size: 0.75rem;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--strong);
	}
	.check {
		display: flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.6rem;
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--ink);
	}
</style>
