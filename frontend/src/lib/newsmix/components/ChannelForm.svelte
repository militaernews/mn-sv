<script lang="ts">
	/** The channel form shared by "add channel" and "edit channel": sections for the channel,
	 * its placement and editorial settings, with a live preview and a save bar. */
	import type { Action } from 'svelte/action';
	import type { Readable, Writable } from 'svelte/store';
	import IconPlus from '~icons/lucide/plus';
	import IconTrash from '~icons/lucide/trash-2';
	import IconImage from '~icons/lucide/image';
	import IconCircleHelp from '~icons/lucide/circle-help';
	import IconCheck from '~icons/lucide/check';
	import IconCircleAlert from '~icons/lucide/circle-alert';
	import IconRadio from '~icons/lucide/radio';
	import IconMapPin from '~icons/lucide/map-pin';
	import IconPenLine from '~icons/lucide/pen-line';
	import IconLock from '~icons/lucide/lock';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { regionFlag, regionName } from '#lib/newsmix/regions.js';
	import { hasNonLatin } from '#lib/newsmix/analysis.js';
	import { parseChannelLink } from '#lib/newsmix/channelForm.js';
	import { RELIABILITY_SCORES } from '#lib/newsmix/reliability.js';
	import SearchSelect from '#lib/SearchSelect.svelte';
	import ChannelAvatar from './ChannelAvatar.svelte';
	import BiasSelect from './BiasSelect.svelte';
	import ChannelClassificationFields from './ChannelClassificationFields.svelte';

	type Values = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
	interface Props {
		mode: 'new' | 'edit';
		canModerate: boolean;
		form: Writable<Values>;
		// Superforms nests array errors as `{ _errors }`; plain fields are string lists.
		errors: Readable<object>;
		submitting: Readable<boolean>;
		enhance: Action<HTMLFormElement>;
		action?: string;
		/** Edit only: the stored avatar (a same-origin URL) and admin reference data. */
		currentAvatar?: string | null;
		destinations?: { channelId: number; name: string }[];
		account?: string | null;
		/** False while nothing differs from the stored channel. */
		dirty?: boolean;
		/** Edit only: the automated category and official suggestion. */
		suggestion?: { category: string | null; official: boolean | null } | null;
	}

	let {
		mode,
		canModerate,
		form,
		errors,
		submitting,
		enhance,
		action,
		currentAvatar = null,
		destinations = [],
		account = null,
		dirty = true,
		suggestion = null
	}: Props = $props();

	let pattern = $state('');
	let linkInput = $state('');
	let linkError = $state(false);
	let showHelp = $state(false);
	let avatarPreview = $state<string | null>(null);
	let avatarError = $state('');
	let fileInput = $state<HTMLInputElement>();

	const locale = $derived(localeState.value);
	const admin = $derived(mode === 'edit' && canModerate);
	const reliabilityLabel = (value: number) =>
		[
			m.nmReliability1(),
			m.nmReliability2(),
			m.nmReliability3(),
			m.nmReliability4(),
			m.nmReliability5()
		][value - 1];
	const destinationOptions = $derived(
		destinations.map((destination) => ({
			value: String(destination.channelId),
			label: destination.name,
			hint: String(destination.channelId)
		}))
	);
	const isPrivate = $derived(!String($form.username ?? '').trim());
	const error = (key: string): string | undefined => {
		const value = ($errors as Record<string, unknown>)[key];
		if (Array.isArray(value)) return value[0];
		if (value && typeof value === 'object' && '_errors' in value) {
			return (value as { _errors?: string[] })._errors?.[0];
		}
		return undefined;
	};
	const filled = (key: string) => String($form[key] ?? '').trim() !== '';

	/** Required fields that are still empty, named as in their labels. */
	const missing = $derived(
		[
			mode === 'new' && !filled('channelId') ? m.nmFieldChannelId() : null,
			!filled('channelName') ? m.nmFieldName() : null,
			!filled('bias') ? m.nmFieldRegion() : null,
			isPrivate && !filled('invite') ? m.nmFieldInvite() : null
		].filter(Boolean) as string[]
	);
	const unchanged = $derived(mode === 'edit' && !dirty && !avatarPreview);

	const preview = $derived({
		name:
			String((admin && $form.displayName) || $form.channelName || '').trim() ||
			m.nmPreviewUnnamed(),
		username: String($form.username ?? '').trim(),
		flag: regionFlag($form.bias as string),
		region: $form.bias ? regionName($form.bias as string, locale) : '',
		description: admin ? String($form.description ?? '').trim() : '',
		feed: destinations.find((item) => String(item.channelId) === String($form.destination ?? ''))
			?.name
	});

	function addPattern() {
		const value = pattern.trim();
		if (!value) return;
		const bloats = ($form.bloats as string[]) ?? [];
		if (!bloats.includes(value)) $form.bloats = [...bloats, value];
		pattern = '';
	}

	function removePattern(index: number) {
		$form.bloats = ($form.bloats as string[]).filter((_, i) => i !== index);
	}

	function useLink() {
		const parsed = parseChannelLink(linkInput);
		linkError = !parsed;
		if (!parsed) return;
		if ('channelId' in parsed) $form.channelId = parsed.channelId;
		else $form.username = parsed.username;
		linkInput = '';
	}

	function pickAvatar(event: Event) {
		const file = (event.currentTarget as HTMLInputElement).files?.[0];
		avatarError = '';
		if (!file) return;
		if (!file.type.startsWith('image/')) avatarError = m.nmErrImageType();
		else if (file.size > 5 * 1024 * 1024) avatarError = m.nmErrImageSize();
		if (avatarError) {
			clearAvatar();
			return;
		}
		if (avatarPreview) URL.revokeObjectURL(avatarPreview);
		avatarPreview = URL.createObjectURL(file);
	}

	function clearAvatar() {
		if (avatarPreview) URL.revokeObjectURL(avatarPreview);
		avatarPreview = null;
		if (fileInput) fileInput.value = '';
	}
</script>

{#snippet hint(key: string, text?: string)}
	{#if error(key)}
		<p class="mt-1 flex items-center gap-1 text-xs text-error" id="nm-hint-{key}">
			<IconCircleAlert class="size-3.5 shrink-0" aria-hidden="true" />{error(key)}
		</p>
	{:else if text}
		<p class="mt-1 text-xs text-base-content/60" id="nm-hint-{key}">{text}</p>
	{/if}
{/snippet}

{#snippet heading(id: string, Icon: typeof IconRadio, title: string, text: string)}
	<header class="mb-4 flex items-start gap-3">
		<span
			class="grid size-9 shrink-0 place-items-center rounded-full bg-primary/10 text-primary"
			aria-hidden="true"><Icon class="size-4.5" /></span
		>
		<div>
			<h2 {id} class="text-base leading-tight font-bold">{title}</h2>
			<p class="mt-0.5 text-xs text-base-content/60">{text}</p>
		</div>
	</header>
{/snippet}

<form
	method="POST"
	{action}
	use:enhance
	enctype={mode === 'edit' ? 'multipart/form-data' : undefined}
	class="grid gap-5 lg:grid-cols-[minmax(0,1fr)_17rem] lg:items-start"
>
	<div class="min-w-0 space-y-5">
		<!-- Channel -->
		<section class="tg-panel space-y-4 p-4 sm:p-5" aria-labelledby="nm-sec-channel">
			{@render heading('nm-sec-channel', IconRadio, m.nmFormChannel(), m.nmFormChannelHint())}

			{#if mode === 'new'}
				<div>
					<div class="mb-1.5 flex items-center gap-2">
						<label for="nm-channel-id" class="text-sm font-medium">{m.nmFieldChannelId()} *</label>
						<button
							type="button"
							class="btn btn-circle btn-ghost btn-sm"
							aria-expanded={showHelp}
							aria-controls="nm-id-help"
							aria-label={m.nmIdHelpToggle()}
							onclick={() => (showHelp = !showHelp)}
						>
							<IconCircleHelp class="size-4" aria-hidden="true" />
						</button>
					</div>
					{#if showHelp}
						<div id="nm-id-help" class="mb-3 rounded-field bg-info/10 p-3 text-sm">
							<p>{m.nmIdHelpText()}</p>
							<div class="mt-2 flex gap-2">
								<input
									type="text"
									class="input w-full rounded-field text-base"
									placeholder="https://t.me/c/1234567890/123"
									aria-label={m.nmIdHelpPaste()}
									bind:value={linkInput}
									onkeydown={(event) => {
										if (event.key === 'Enter') {
											event.preventDefault();
											useLink();
										}
									}}
								/>
								<button type="button" class="btn rounded-full" onclick={useLink}>
									{m.nmIdHelpUse()}
								</button>
							</div>
							{#if linkError}<p class="mt-1 text-xs text-error">{m.nmIdHelpFailed()}</p>{/if}
						</div>
					{/if}
					<input
						id="nm-channel-id"
						name="channelId"
						inputmode="numeric"
						autocomplete="off"
						placeholder="-1001234567890"
						class="input w-full rounded-field font-mono text-base"
						class:input-error={error('channelId')}
						aria-invalid={Boolean(error('channelId'))}
						aria-describedby="nm-hint-channelId"
						bind:value={$form.channelId}
					/>
					{@render hint('channelId', m.nmFieldChannelIdHint())}
				</div>
			{/if}

			<div>
				<label for="nm-name" class="mb-1.5 block text-sm font-medium">{m.nmFieldName()} *</label>
				<input
					id="nm-name"
					name="channelName"
					autocomplete="off"
					class="input w-full rounded-field text-base"
					class:input-error={error('channelName')}
					aria-invalid={Boolean(error('channelName'))}
					aria-describedby="nm-hint-channelName"
					bind:value={$form.channelName}
				/>
				{@render hint('channelName')}
			</div>

			<div class="grid gap-4 sm:grid-cols-2">
				<div>
					<label for="nm-username" class="mb-1.5 block text-sm font-medium"
						>{m.nmFieldUsername()}</label
					>
					<label class="input w-full rounded-field" class:input-error={error('username')}>
						<span class="text-base-content/50">@</span>
						<input
							id="nm-username"
							name="username"
							class="text-base"
							autocomplete="off"
							autocapitalize="off"
							spellcheck="false"
							aria-invalid={Boolean(error('username'))}
							aria-describedby="nm-hint-username"
							bind:value={$form.username}
						/>
					</label>
					{@render hint('username', m.nmFieldUsernameHint())}
				</div>
				<div>
					<label for="nm-invite" class="mb-1.5 block text-sm font-medium">
						{m.nmFieldInvite()}{isPrivate ? ' *' : ''}
					</label>
					<input
						id="nm-invite"
						name="invite"
						autocomplete="off"
						placeholder="https://t.me/+AbCdEfGhIjK"
						class="input w-full rounded-field text-base"
						class:input-error={error('invite')}
						aria-invalid={Boolean(error('invite'))}
						aria-describedby="nm-hint-invite"
						bind:value={$form.invite}
					/>
					{@render hint('invite', isPrivate ? m.nmFieldInviteRequired() : m.nmFieldInviteHint())}
				</div>
			</div>

			{#if mode === 'edit'}
				<div>
					<span class="mb-1.5 block text-sm font-medium">{m.nmFieldAvatar()}</span>
					{#if isPrivate}
						<div class="flex items-center gap-3">
							{#if avatarPreview}
								<img
									src={avatarPreview}
									alt=""
									width="64"
									height="64"
									class="size-16 rounded-full object-cover"
								/>
							{:else}
								<ChannelAvatar
									name={String($form.channelName ?? '#')}
									avatarUrl={$form.avatar ? currentAvatar : null}
									size="lg"
								/>
							{/if}
							<div class="flex flex-wrap gap-2">
								<label class="btn btn-outline btn-sm min-h-11 rounded-full">
									<IconImage class="size-4" aria-hidden="true" />{m.nmAvatarPick()}
									<input
										bind:this={fileInput}
										type="file"
										name="avatarFile"
										accept="image/*"
										class="sr-only"
										onchange={pickAvatar}
									/>
								</label>
								{#if avatarPreview || $form.avatar}
									<button
										type="button"
										class="btn btn-ghost btn-sm min-h-11 rounded-full"
										onclick={() => {
											clearAvatar();
											$form.avatar = '';
										}}
									>
										<IconTrash class="size-4" aria-hidden="true" />{m.nmAvatarRemove()}
									</button>
								{/if}
							</div>
						</div>
						<input type="hidden" name="avatar" value={$form.avatar ?? ''} />
						{#if avatarError}
							<p class="mt-1 text-xs text-error" role="alert">{avatarError}</p>
						{:else}
							<p class="mt-1 text-xs text-base-content/60">{m.nmAvatarHint()}</p>
						{/if}
					{:else}
						<p class="text-sm text-base-content/60">{m.nmAvatarPublic()}</p>
					{/if}
				</div>
			{/if}
		</section>

		<!-- Placement -->
		<section class="tg-panel space-y-4 p-4 sm:p-5" aria-labelledby="nm-sec-placement">
			{@render heading(
				'nm-sec-placement',
				IconMapPin,
				m.nmFormPlacement(),
				m.nmFormPlacementHint()
			)}

			<div class="grid gap-4 sm:grid-cols-2">
				<div>
					<label for="nm-region" class="mb-1.5 block text-sm font-medium"
						>{m.nmFieldRegion()} *</label
					>
					<BiasSelect
						id="nm-region"
						bind:value={$form.bias}
						invalid={Boolean(error('bias'))}
						describedby="nm-hint-bias"
					/>
					{@render hint('bias', m.nmFieldRegionMulti())}
				</div>

				{#if admin}
					<div>
						<label for="nm-destination" class="mb-1.5 block text-sm font-medium">
							{m.nmDestination()}
						</label>
						<SearchSelect
							id="nm-destination"
							name="destination"
							label={m.nmDestination()}
							options={destinationOptions}
							bind:value={$form.destination}
							placeholder={m.nmNone()}
						/>
					</div>
				{/if}
			</div>

			{#if admin}
				<div>
					<span class="mb-1.5 block text-sm font-medium">{m.nmPostingAccount()}</span>
					<p class="rounded-field bg-base-300/40 px-3 py-2 text-sm">{account ?? m.nmNone()}</p>
					<p class="mt-1 text-xs text-base-content/60">{m.nmPostingAccountHint()}</p>
				</div>
				<div class="flex flex-wrap gap-x-6 gap-y-2">
					<label class="flex min-h-11 items-center gap-2 text-sm font-medium">
						<input
							type="checkbox"
							name="isActive"
							class="toggle toggle-sm"
							bind:checked={$form.isActive}
						/>
						{m.nmActive()}
					</label>
					<label class="flex min-h-11 items-center gap-2 text-sm font-medium">
						<input
							type="checkbox"
							name="isSpread"
							class="toggle toggle-sm"
							bind:checked={$form.isSpread}
						/>
						{m.nmSpreadLong()}
					</label>
				</div>
			{/if}
		</section>

		<!-- Editorial -->
		<section class="tg-panel space-y-4 p-4 sm:p-5" aria-labelledby="nm-sec-editorial">
			{@render heading(
				'nm-sec-editorial',
				IconPenLine,
				m.nmFormEditorial(),
				m.nmFormEditorialHint()
			)}

			{#if admin}
				<div>
					<label for="nm-display" class="mb-1.5 block text-sm font-medium">
						{m.nmFieldDisplayName()}
					</label>
					<input
						id="nm-display"
						name="displayName"
						class="input w-full rounded-field text-base"
						bind:value={$form.displayName}
					/>
					{#if hasNonLatin($form.displayName || $form.channelName)}
						<p class="mt-1 flex items-center gap-1 text-xs text-warning" role="status">
							<IconCircleAlert
								class="size-3.5 shrink-0"
								aria-hidden="true"
							/>{m.nmDisplayNameNotLatin()}
						</p>
					{/if}
					<p class="mt-1 text-xs text-base-content/60">{m.nmFieldDisplayNameHint()}</p>
				</div>
				<ChannelClassificationFields
					bind:category={$form.category}
					bind:official={$form.official}
					{suggestion}
				/>
				<div>
					<label for="nm-description" class="mb-1.5 block text-sm font-medium">
						{m.nmFieldDescription()}
					</label>
					<textarea
						id="nm-description"
						name="description"
						rows="3"
						class="textarea w-full rounded-field text-base"
						bind:value={$form.description}></textarea>
				</div>
				<div class="sm:w-1/2">
					<label for="nm-rating" class="mb-1.5 block text-sm font-medium">{m.nmRating()}</label>
					<input
						id="nm-rating"
						name="rating"
						type="number"
						inputmode="numeric"
						class="input w-full rounded-field text-base"
						bind:value={$form.rating}
					/>
				</div>
				<div class="grid gap-3 sm:grid-cols-[9rem_minmax(0,1fr)]">
					<div>
						<label for="nm-reliability" class="mb-1.5 block text-sm font-medium">
							{m.nmReliability()}
						</label>
						<select
							id="nm-reliability"
							name="reliability"
							class="select w-full rounded-field"
							bind:value={$form.reliability}
						>
							<option value="">{m.nmReliabilityUnrated()}</option>
							{#each RELIABILITY_SCORES as value (value)}
								<option value={String(value)}>{value} · {reliabilityLabel(value)}</option>
							{/each}
						</select>
					</div>
					<div>
						<label for="nm-reliability-note" class="mb-1.5 block text-sm font-medium">
							{m.nmReliabilityReason()}
						</label>
						<input
							id="nm-reliability-note"
							name="reliabilityNote"
							class="input w-full rounded-field text-base"
							maxlength="300"
							bind:value={$form.reliabilityNote}
						/>
					</div>
				</div>
			{/if}

			<div>
				<span class="mb-1 block text-sm font-medium" id="nm-bloats-label">{m.nmFieldBloats()}</span>
				<p class="mb-2 text-xs text-base-content/60">{m.nmBloatsHint()}</p>
				<div class="flex gap-2">
					<input
						class="input w-full rounded-field font-mono text-base"
						placeholder={m.nmBloatsPlaceholder()}
						aria-label={m.nmBloatsAdd()}
						bind:value={pattern}
						onkeydown={(event) => {
							if (event.key === 'Enter') {
								event.preventDefault();
								addPattern();
							}
						}}
					/>
					<button
						type="button"
						class="btn btn-outline rounded-full"
						onclick={addPattern}
						disabled={!pattern.trim()}
					>
						<IconPlus class="size-4" aria-hidden="true" /><span class="sr-only sm:not-sr-only"
							>{m.nmBloatsAdd()}</span
						>
					</button>
				</div>
				<ul class="mt-2 space-y-2" aria-labelledby="nm-bloats-label">
					{#each ($form.bloats as string[]) ?? [] as value, index (value)}
						<li class="flex items-center gap-2 rounded-field bg-base-300/40 py-1 pr-1 pl-3">
							<input type="hidden" name="bloats" {value} />
							<code class="min-w-0 flex-1 text-sm break-all">{value}</code>
							<button
								type="button"
								class="btn btn-circle btn-ghost btn-sm hover:text-error"
								aria-label={m.nmBloatsRemove()}
								onclick={() => removePattern(index)}
							>
								<IconTrash class="size-4" aria-hidden="true" />
							</button>
						</li>
					{:else}
						<li class="text-sm text-base-content/50">{m.nmBloatsEmpty()}</li>
					{/each}
				</ul>
			</div>
		</section>
	</div>

	<!-- Live preview -->
	<aside
		class="order-first lg:sticky lg:top-20 lg:order-none"
		aria-labelledby="nm-preview-title"
		aria-live="polite"
	>
		<h2
			id="nm-preview-title"
			class="mb-2 text-xs font-bold tracking-wider text-base-content/60 uppercase"
		>
			{m.nmPreviewTitle()}
		</h2>
		<div class="tg-panel flex items-start gap-3 p-4">
			{#if avatarPreview}
				<img
					src={avatarPreview}
					alt=""
					width="48"
					height="48"
					class="size-12 shrink-0 rounded-full object-cover"
				/>
			{:else}
				<ChannelAvatar
					name={preview.name}
					username={preview.username || null}
					avatarUrl={$form.avatar ? currentAvatar : null}
					size="md"
				/>
			{/if}
			<div class="min-w-0 flex-1">
				<p class="truncate leading-tight font-semibold">{preview.name}</p>
				<p class="mt-0.5 flex min-w-0 items-center gap-1.5 text-sm text-base-content/60">
					{#if preview.username}
						<span class="truncate">@{preview.username}</span>
					{:else}
						<IconLock class="size-3.5 shrink-0" aria-hidden="true" />
						<span class="truncate">{m.nmPreviewPrivate()}</span>
					{/if}
				</p>
				<p class="mt-1 truncate text-sm">
					{#if preview.region}
						{#if preview.flag}<span aria-hidden="true">{preview.flag}</span>{/if}
						{preview.region}
					{:else}
						<span class="text-base-content/50">{m.nmPreviewNoRegion()}</span>
					{/if}
				</p>
				{#if preview.description}
					<p class="mt-2 line-clamp-3 text-xs text-base-content/70">{preview.description}</p>
				{/if}
				{#if admin}
					<div class="mt-2 flex flex-wrap gap-1.5">
						<span class="badge badge-sm {$form.isActive ? 'badge-success' : 'badge-ghost'}">
							{$form.isActive ? m.nmPreviewActive() : m.nmPreviewInactive()}
						</span>
						{#if preview.feed}
							<span class="badge badge-outline badge-sm"
								>{m.nmPreviewFeed({ name: preview.feed })}</span
							>
						{/if}
					</div>
				{/if}
			</div>
		</div>
	</aside>

	<!-- Save bar: sticks above the bottom navigation on phones -->
	<div class="nm-savebar lg:col-span-2">
		<p class="mr-auto min-w-0 text-xs" aria-live="polite">
			{#if missing.length}
				<span class="flex items-center gap-1 text-warning">
					<IconCircleAlert class="size-3.5 shrink-0" aria-hidden="true" />
					{m.nmMissingFields({ fields: missing.join(', ') })}
				</span>
			{:else if unchanged}
				<span class="text-base-content/60">{m.nmNoChanges()}</span>
			{:else if !canModerate}
				<span class="text-base-content/60">{m.nmReviewNotice()}</span>
			{:else}
				<span class="text-success">{m.nmReadyToSave()}</span>
			{/if}
		</p>
		<button
			type="submit"
			class="btn btn-primary min-h-11 rounded-full"
			disabled={$submitting || unchanged}
		>
			{#if $submitting}
				<span class="loading loading-sm loading-spinner"></span>
			{:else}
				<IconCheck class="size-4" aria-hidden="true" />
			{/if}
			{#if mode === 'new'}
				{canModerate ? m.nmCreateChannel() : m.nmSubmitChannel()}
			{:else}
				{canModerate ? m.nmSaveChanges() : m.nmSubmitEdit()}
			{/if}
		</button>
	</div>
</form>

<style>
	.nm-savebar {
		position: sticky;
		/* Above the fixed bottom navigation: dock offset (0.75rem) + its height
		   (3.5rem) + border + a little air, on phones with a safe area. */
		bottom: calc(0.75rem + 3.5rem + 1px + env(safe-area-inset-bottom) + 0.5rem);
		z-index: 20;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: flex-end;
		gap: 0.75rem;
		border: 1px solid var(--line);
		border-radius: var(--radius-box, 1rem);
		background: var(--bg-glass);
		padding: 0.625rem 0.75rem 0.625rem 1rem;
		backdrop-filter: blur(10px);
		box-shadow: 0 8px 24px -16px rgb(0 0 0 / 0.4);
	}
	@media (min-width: 640px) {
		.nm-savebar {
			bottom: 1rem;
		}
	}
</style>
