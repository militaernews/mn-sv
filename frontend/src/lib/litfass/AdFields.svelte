<script lang="ts">
	/** The advert form, split into sections so the wizard can show one at a time. */
	import IconSparkles from '~icons/lucide/sparkles';
	import { CATEGORIES, PLACEMENTS, type Draft } from './adForm.js';
	import { t } from './i18n.js';

	type Section = 'link' | 'texts' | 'look' | 'settings';
	let {
		draft = $bindable(),
		sections = ['link', 'texts', 'look', 'settings']
	}: { draft: Draft; sections?: Section[] } = $props();

	const show = (name: Section) => sections.includes(name);
	const LANGS = [
		{ key: 'en', legend: 'englishText' },
		{ key: 'de', legend: 'germanText' },
		{ key: 'ab', legend: 'abVariant' }
	] as const;

	/** Fill empty texts from a t.me link, so a first draft takes one click. */
	function suggest() {
		const name = draft.url.match(/t\.me\/([A-Za-z0-9_]+)/)?.[1] ?? '';
		draft.en.title ||= name ? `@${name}` : t('suggestTitle');
		draft.en.body ||= t('suggestBody');
		draft.en.cta ||= t('suggestCta');
	}
</script>

<div class="grid gap-4 sm:grid-cols-2">
	{#if show('link')}
		<label class="field sm:col-span-2">
			{t('link')}
			<input
				class="input-lf"
				type="url"
				inputmode="url"
				autocapitalize="off"
				bind:value={draft.url}
			/>
		</label>
		<label class="field">
			{t('emoji')}
			<input class="input-lf" bind:value={draft.emoji} maxlength="8" />
		</label>
		<label class="field">
			{t('taskField')}
			<input class="input-lf" bind:value={draft.taskChat} placeholder="@channel" />
			<small>{t('taskHint')}</small>
		</label>
		<label class="field sm:col-span-2">
			{t('videoField')}
			<input
				class="input-lf"
				type="url"
				bind:value={draft.video}
				placeholder="https://t.me/channel/123"
			/>
			<small>{t('videoHint')}</small>
		</label>
		<div class="sm:col-span-2">
			<button type="button" class="btn min-h-10 rounded-full btn-outline btn-sm" onclick={suggest}>
				<IconSparkles class="size-4" aria-hidden="true" />
				{t('suggest')}
			</button>
		</div>
	{/if}

	{#if show('texts')}
		{#each LANGS as lang (lang.key)}
			<fieldset class="group sm:col-span-2">
				<legend>{t(lang.legend)}</legend>
				<div class="grid gap-3 sm:grid-cols-[1fr_1.6fr_0.8fr]">
					<label class="field">
						{t('titleLabel')}
						<input class="input-lf" bind:value={draft[lang.key].title} maxlength="60" />
					</label>
					<label class="field">
						{t('bodyLabel')}
						<input class="input-lf" bind:value={draft[lang.key].body} maxlength="200" />
					</label>
					<label class="field">
						{t('buttonLabel')}
						<input class="input-lf" bind:value={draft[lang.key].cta} maxlength="30" />
					</label>
				</div>
			</fieldset>
		{/each}
	{/if}

	{#if show('look')}
		<fieldset class="group sm:col-span-2">
			<legend>{t('look')}</legend>
			<div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
				<label class="field">
					{t('variant')}
					<select class="input-lf" bind:value={draft.variant}>
						<option value="card">{t('variantCard')}</option>
						<option value="banner">{t('variantBanner')}</option>
						<option value="poster">{t('variantPoster')}</option>
					</select>
				</label>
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
		</fieldset>
		<fieldset class="group">
			<legend>{t('placements')}</legend>
			<div class="flex flex-wrap gap-2">
				{#each PLACEMENTS as item (item)}
					<label class="chip">
						<input type="checkbox" value={item} bind:group={draft.placements} />
						{item}
					</label>
				{/each}
			</div>
		</fieldset>
		<fieldset class="group">
			<legend>{t('categories')}</legend>
			<div class="flex flex-wrap gap-2">
				{#each CATEGORIES as item (item)}
					<label class="chip">
						<input type="checkbox" value={item} bind:group={draft.categories} />
						{item}
					</label>
				{/each}
			</div>
		</fieldset>
	{/if}

	{#if show('settings')}
		<label class="field">
			{t('weightLabel')}
			<input class="input-lf" type="number" min="0" max="1000" bind:value={draft.weight} />
		</label>
		<div class="grid grid-cols-2 gap-3">
			<label class="field">
				{t('start')}
				<input class="input-lf" type="date" bind:value={draft.start} />
			</label>
			<label class="field">
				{t('end')}
				<input class="input-lf" type="date" bind:value={draft.end} />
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
	{/if}
</div>

<style>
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
		font-size: 0.875rem;
		font-weight: 400;
		color: var(--ink);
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
	.chip {
		display: inline-flex;
		cursor: pointer;
		align-items: center;
		gap: 0.4rem;
		border-radius: 999px;
		border: 1px solid var(--line);
		padding: 0.3rem 0.75rem;
		font-size: 0.8rem;
		font-weight: 600;
		color: var(--ink);
	}
	.chip:has(input:checked) {
		border-color: var(--accent);
		background: var(--accent-soft);
		color: var(--accent);
	}
	.chip input {
		accent-color: var(--accent);
	}
	.check {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--ink);
	}
</style>
