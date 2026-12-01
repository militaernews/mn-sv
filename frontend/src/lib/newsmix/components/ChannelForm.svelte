<script lang="ts">
	/** The channel form shared by "add channel" and "edit channel". */
	import type { Action } from 'svelte/action';
	import type { Readable, Writable } from 'svelte/store';
	import IconPlus from '~icons/lucide/plus';
	import IconTrash from '~icons/lucide/trash-2';
	import IconImage from '~icons/lucide/image';
	import IconCircleHelp from '~icons/lucide/circle-help';
	import IconCheck from '~icons/lucide/check';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { REGION_CHOICES, regionFlag, regionName } from '#lib/newsmix/regions.js';
	import { parseChannelLink } from '#lib/newsmix/channelForm.js';
	import ChannelAvatar from './ChannelAvatar.svelte';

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
		dirty = true
	}: Props = $props();

	const locale = $derived(localeState.value);
	const regions = $derived(
		[...new Set([...REGION_CHOICES, ...($form.bias ? [$form.bias as string] : [])])].map(
			(value) => {
				const flag = regionFlag(value);
				return { value, label: [flag, regionName(value, locale)].filter(Boolean).join(' ') };
			}
		)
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

	let pattern = $state('');
	let linkInput = $state('');
	let linkError = $state(false);
	let showHelp = $state(false);
	let avatarPreview = $state<string | null>(null);
	let avatarError = $state('');
	let fileInput = $state<HTMLInputElement>();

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
		<p class="mt-1 text-xs text-error" id="{key}-error">{error(key)}</p>
	{:else if text}
		<p class="mt-1 text-xs text-base-content/60">{text}</p>
	{/if}
{/snippet}

<form
	method="POST"
	{action}
	use:enhance
	enctype={mode === 'edit' ? 'multipart/form-data' : undefined}
	class="space-y-5"
>
	<fieldset class="tg-panel space-y-4 p-4 sm:p-5">
		<legend class="sr-only">{m.nmFormBasics()}</legend>

		{#if mode === 'new'}
			<div>
				<div class="mb-1.5 flex items-center gap-2">
					<label for="nm-channel-id" class="text-sm font-medium">{m.nmFieldChannelId()} *</label>
					<button
						type="button"
						class="btn btn-circle btn-ghost btn-xs"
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
								class="input w-full rounded-field input-sm"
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
							<button type="button" class="btn rounded-full btn-sm" onclick={useLink}>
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
					class="input w-full rounded-field font-mono"
					class:input-error={error('channelId')}
					aria-invalid={Boolean(error('channelId'))}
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
				class="input w-full rounded-field"
				class:input-error={error('channelName')}
				aria-invalid={Boolean(error('channelName'))}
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
						autocomplete="off"
						autocapitalize="off"
						spellcheck="false"
						aria-invalid={Boolean(error('username'))}
						bind:value={$form.username}
					/>
				</label>
				{@render hint('username', m.nmFieldUsernameHint())}
			</div>
			<div>
				<label for="nm-region" class="mb-1.5 block text-sm font-medium">{m.nmFieldRegion()} *</label
				>
				<select
					id="nm-region"
					name="bias"
					class="select w-full rounded-field"
					class:select-error={error('bias')}
					aria-invalid={Boolean(error('bias'))}
					bind:value={$form.bias}
				>
					<option value="">{m.nmFieldRegionPick()}</option>
					{#each regions as region (region.value)}
						<option value={region.value}>{region.label}</option>
					{/each}
				</select>
				{@render hint('bias')}
			</div>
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
				class="input w-full rounded-field"
				class:input-error={error('invite')}
				aria-invalid={Boolean(error('invite'))}
				bind:value={$form.invite}
			/>
			{@render hint('invite', isPrivate ? m.nmFieldInviteRequired() : m.nmFieldInviteHint())}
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
							<label class="btn rounded-full btn-outline btn-sm">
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
									class="btn rounded-full btn-ghost btn-sm"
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
						<p class="mt-1 text-xs text-error">{avatarError}</p>
					{:else}
						<p class="mt-1 text-xs text-base-content/60">{m.nmAvatarHint()}</p>
					{/if}
				{:else}
					<p class="text-sm text-base-content/60">{m.nmAvatarPublic()}</p>
				{/if}
			</div>
		{/if}
	</fieldset>

	{#if mode === 'edit' && canModerate}
		<fieldset class="tg-panel space-y-4 border-warning/40 p-4 sm:p-5">
			<legend class="float-left mb-1 w-full text-sm font-bold">{m.nmFormAdmin()}</legend>
			<div class="clear-both">
				<label for="nm-display" class="mb-1.5 block text-sm font-medium">
					{m.nmFieldDisplayName()}
				</label>
				<input
					id="nm-display"
					name="displayName"
					class="input w-full rounded-field"
					bind:value={$form.displayName}
				/>
				<p class="mt-1 text-xs text-base-content/60">{m.nmFieldDisplayNameHint()}</p>
			</div>
			<div>
				<label for="nm-description" class="mb-1.5 block text-sm font-medium">
					{m.nmFieldDescription()}
				</label>
				<textarea
					id="nm-description"
					name="description"
					rows="3"
					class="textarea w-full rounded-field"
					bind:value={$form.description}></textarea>
			</div>
			<div class="grid gap-4 sm:grid-cols-2">
				<div>
					<label for="nm-rating" class="mb-1.5 block text-sm font-medium">{m.nmRating()}</label>
					<input
						id="nm-rating"
						name="rating"
						type="number"
						inputmode="numeric"
						class="input w-full rounded-field"
						bind:value={$form.rating}
					/>
				</div>
				<div>
					<label for="nm-destination" class="mb-1.5 block text-sm font-medium">
						{m.nmDestination()}
					</label>
					<select
						id="nm-destination"
						name="destination"
						class="select w-full rounded-field"
						bind:value={$form.destination}
					>
						<option value="">{m.nmNone()}</option>
						{#each destinations as destination (destination.channelId)}
							<option value={String(destination.channelId)}>{destination.name}</option>
						{/each}
					</select>
				</div>
			</div>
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
		</fieldset>
	{/if}

	<fieldset class="tg-panel p-4 sm:p-5">
		<legend class="float-left mb-1 w-full text-sm font-bold">{m.nmFieldBloats()}</legend>
		<p class="clear-both mb-3 text-xs text-base-content/60">{m.nmBloatsHint()}</p>
		<div class="flex gap-2">
			<input
				class="input w-full rounded-field font-mono text-sm"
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
				class="btn rounded-full btn-outline"
				onclick={addPattern}
				disabled={!pattern.trim()}
			>
				<IconPlus class="size-4" aria-hidden="true" /><span class="sr-only sm:not-sr-only"
					>{m.nmBloatsAdd()}</span
				>
			</button>
		</div>
		{#each ($form.bloats as string[]) ?? [] as value, index (value)}
			<input type="hidden" name="bloats" {value} />
			<div class="mt-2 flex items-start gap-2 rounded-field bg-base-300/40 px-3 py-2">
				<code class="min-w-0 flex-1 text-sm break-all">{value}</code>
				<button
					type="button"
					class="btn btn-circle btn-ghost btn-xs hover:text-error"
					aria-label={m.nmBloatsRemove()}
					onclick={() => removePattern(index)}
				>
					<IconTrash class="size-3.5" aria-hidden="true" />
				</button>
			</div>
		{:else}
			<p class="mt-2 text-sm text-base-content/50">{m.nmBloatsEmpty()}</p>
		{/each}
	</fieldset>

	<div class="flex flex-wrap items-center justify-end gap-3">
		{#if !canModerate}
			<p class="mr-auto text-xs text-base-content/60">{m.nmReviewNotice()}</p>
		{/if}
		<button
			type="submit"
			class="btn rounded-full btn-primary"
			disabled={$submitting || (mode === 'edit' && !dirty && !avatarPreview)}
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
