<!-- src/routes/channel/new/+page.svelte -->
<script lang="ts">
	import { superForm } from 'sveltekit-superforms';
	import { valibotClient } from 'sveltekit-superforms/adapters';
	import * as v from 'valibot';
	import FluentArrowLeft24Regular from '~icons/fluent/arrow-left-24-regular';
	import FluentCheckmark24Regular from '~icons/fluent/checkmark-24-regular';
	import FluentErrorCircle24Regular from '~icons/fluent/error-circle-24-regular';
	import FluentInfo24Regular from '~icons/fluent/info-24-regular';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const channelSchema = v.object({
		channelName: v.pipe(v.string(), v.minLength(1, 'Channel name is required'), v.trim()),
		username: v.pipe(
			v.string(),
			v.minLength(1, 'Username is required'),
			v.trim(),
			v.regex(/^@?[a-zA-Z0-9_]+$/, 'Username can only contain letters, numbers, and underscores')
		),
		bias: v.pipe(v.string(), v.minLength(1, 'Region is required')),
		invite: v.optional(v.pipe(v.string(), v.trim()), ''),
		avatar: v.optional(v.pipe(v.string(), v.url('Invalid URL format'), v.trim()), '')
	});

	const BIAS_OPTIONS = [
		{ value: '🇺🇦', label: 'Ukraine', flag: '🇺🇦' },
		{ value: '🇷🇺', label: 'Russia', flag: '🇷🇺' },
		{ value: '🇬🇧', label: 'United Kingdom', flag: '🇬🇧' },
		{ value: '🇯🇵', label: 'Japan', flag: '🇯🇵' },
		{ value: '🇨🇦', label: 'Canada', flag: '🇨🇦' }
	];

	let showSuccess = $state(false);
	let successMessage = $state('');

	const { form, errors, enhance, delayed, message, submitting } = superForm(data.form, {
		validators: valibotClient(channelSchema),
		resetForm: true,
		onUpdated: ({ form }) => {
			if (form.message) {
				successMessage = form.message;
				showSuccess = true;
				setTimeout(() => {
					showSuccess = false;
				}, 5000);
			}
		}
	});
</script>

<svelte:head>
	<title>Add New Channel - Telegram Channel Search</title>
	<meta name="description" content="Submit a new Telegram channel for review" />
</svelte:head>

<!-- Header -->
<header class="mb-8">
	<a
		href="/"
		class="group mb-6 inline-flex items-center gap-2 text-white/60 transition-colors hover:text-white"
	>
		<FluentArrowLeft24Regular class="size-5" />
		<span class="text-sm font-medium">Back to Search</span>
	</a>

	<h1 class="mb-2 text-3xl font-bold text-white">Add New Channel</h1>
	<p class="text-white/60">
		{data.isAdmin
			? 'Create a new channel directly'
			: 'Submit a Telegram channel for admin review and approval'}
	</p>
</header>

<!-- Success Message -->
{#if showSuccess && successMessage}
	<div class="alert alert-success mb-6 border-green-500/20 bg-green-500/10 animate-in fade-in slide-in-from-top-2 duration-300">
		<FluentCheckmark24Regular class="size-6 text-green-400" />
		<div>
			<h3 class="font-semibold text-green-400">Success!</h3>
			<div class="text-sm text-green-300/80">{successMessage}</div>
		</div>
	</div>
{/if}

<!-- Loading Overlay -->
{#if $submitting}
	<div class="alert mb-6 border-blue-500/20 bg-blue-500/10 animate-pulse">
		<span class="loading loading-spinner loading-md text-blue-400"></span>
		<div>
			<h3 class="font-semibold text-blue-400">Processing...</h3>
			<div class="text-sm text-blue-300/80">
				{data.isAdmin ? 'Creating channel...' : 'Submitting for review...'}
			</div>
		</div>
	</div>
{/if}

<!-- Info Box -->
{#if !data.isAdmin}
	<div class="alert mb-6 border-blue-500/20 bg-blue-500/10">
		<FluentInfo24Regular class="size-6 text-blue-400" />
		<div class="text-sm text-blue-300/80">
			<strong class="text-blue-400">Note:</strong> Your submission will be reviewed by an admin
			before being added to the channel list. Please ensure all information is accurate.
		</div>
	</div>
{/if}

<!-- Form -->
<div class="rounded-lg border border-white/20 bg-white/5 p-6">
	<form method="POST" action="?/create" use:enhance class="space-y-6">
		<!-- Channel Name -->
		<div>
			<label for="channel-name" class="mb-2 block text-sm font-medium text-white">
				Channel Name <span class="text-red-400">*</span>
			</label>
			<input
				id="channel-name"
				type="text"
				name="channelName"
				placeholder="e.g., BBC News"
				class="w-full rounded-lg border border-white/20 bg-white/5 px-4 py-3 text-white placeholder-white/50 transition-colors focus:border-white/40 focus:bg-white/10 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
				class:border-red-500={$errors.channelName}
				bind:value={$form.channelName}
				disabled={$submitting}
			/>
			{#if $errors.channelName}
				<p class="mt-1 text-xs text-red-400">{$errors.channelName}</p>
			{/if}
		</div>

		<!-- Username -->
		<div>
			<label for="username" class="mb-2 block text-sm font-medium text-white">
				Username <span class="text-red-400">*</span>
			</label>
			<input
				id="username"
				type="text"
				name="username"
				placeholder="e.g., bbcnews (without @)"
				class="w-full rounded-lg border border-white/20 bg-white/5 px-4 py-3 text-white placeholder-white/50 transition-colors focus:border-white/40 focus:bg-white/10 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
				class:border-red-500={$errors.username}
				bind:value={$form.username}
				disabled={$submitting}
			/>
			{#if $errors.username}
				<p class="mt-1 text-xs text-red-400">{$errors.username}</p>
			{:else}
				<p class="mt-1 text-xs text-white/50">Enter the username without the @ symbol</p>
			{/if}
		</div>

		<!-- Region/Bias -->
		<div>
			<label for="bias" class="mb-2 block text-sm font-medium text-white">
				Region <span class="text-red-400">*</span>
			</label>
			<select
				id="bias"
				name="bias"
				class="w-full rounded-lg border border-white/20 bg-white/5 px-4 py-3 text-white transition-colors focus:border-white/40 focus:bg-white/10 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
				class:border-red-500={$errors.bias}
				bind:value={$form.bias}
				disabled={$submitting}
			>
				<option value="" class="bg-gray-900 text-white">Select a region</option>
				{#each BIAS_OPTIONS as option}
					<option value={option.value} class="bg-gray-900 text-white">
						{option.flag}
						{option.label}
					</option>
				{/each}
			</select>
			{#if $errors.bias}
				<p class="mt-1 text-xs text-red-400">{$errors.bias}</p>
			{/if}
		</div>

		<!-- Invite Hash (Optional) -->
		<div>
			<label for="invite" class="mb-2 block text-sm font-medium text-white"> Invite Link </label>
			<input
				id="invite"
				type="text"
				name="invite"
				placeholder="e.g., https://t.me/+AbCdEfGhIjK or just the hash"
				class="w-full rounded-lg border border-white/20 bg-white/5 px-4 py-3 text-white placeholder-white/50 transition-colors focus:border-white/40 focus:bg-white/10 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
				class:border-red-500={$errors.invite}
				bind:value={$form.invite}
				disabled={$submitting}
			/>
			{#if $errors.invite}
				<p class="mt-1 text-xs text-red-400">{$errors.invite}</p>
			{:else}
				<p class="mt-1 text-xs text-white/50">
					Only needed for private channels. Paste the full invite link or just the hash.
				</p>
			{/if}
		</div>

		<!-- Avatar URL (Optional) -->
		<div>
			<label for="avatar" class="mb-2 block text-sm font-medium text-white"> Avatar URL </label>
			<input
				id="avatar"
				type="url"
				name="avatar"
				placeholder="https://example.com/avatar.jpg"
				class="w-full rounded-lg border border-white/20 bg-white/5 px-4 py-3 text-white placeholder-white/50 transition-colors focus:border-white/40 focus:bg-white/10 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
				class:border-red-500={$errors.avatar}
				bind:value={$form.avatar}
				disabled={$submitting}
			/>
			{#if $errors.avatar}
				<p class="mt-1 text-xs text-red-400">{$errors.avatar}</p>
			{:else}
				<p class="mt-1 text-xs text-white/50">
					Optional: Direct link to the channel's avatar image
				</p>
			{/if}
		</div>

		<!-- Submit Button -->
		<div class="flex justify-end pt-4">
		
			<button
				type="submit"
				class="flex items-center gap-2 rounded-lg border border-white/20 bg-white/10 px-6 py-3 font-medium text-white transition-colors hover:border-white/40 hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-50"
				disabled={$submitting}
			>
				{#if $submitting}
					<span class="loading loading-spinner loading-sm"></span>
					<span>Submitting...</span>
				{:else}
					<FluentCheckmark24Regular class="size-5" />
					<span>{data.isAdmin ? 'Create Channel' : 'Submit for Review'}</span>
				{/if}
			</button>
		</div>
	</form>
</div>