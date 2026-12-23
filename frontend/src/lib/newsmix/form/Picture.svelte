<script lang="ts">
	/** The picture of a private channel; public ones use the one from Telegram. */
	import IconImage from '~icons/lucide/image';
	import IconTrash from '~icons/lucide/trash-2';
	import { m } from '#lib/paraglide/messages.js';
	import ChannelAvatar from '../components/ChannelAvatar.svelte';

	interface Props {
		name: string;
		isPrivate: boolean;
		/** The stored picture that is kept: its file id, '' for none. */
		stored: string;
		/** Where it can be seen. */
		storedUrl: string | null;
		/** A freshly picked picture as an object URL. */
		picked: string | null;
		/** Members can suggest another picture, but not to have none. */
		canRemove: boolean;
	}
	let {
		name,
		isPrivate,
		stored = $bindable(''),
		storedUrl,
		picked = $bindable(null),
		canRemove
	}: Props = $props();

	let problem = $state('');
	let input = $state<HTMLInputElement>();

	/** Forgets the picture that was just picked. */
	export function clear() {
		if (picked) URL.revokeObjectURL(picked);
		picked = null;
		if (input) input.value = '';
	}
	function pick(file: File | undefined) {
		problem = '';
		if (!file) return;
		if (!file.type.startsWith('image/')) problem = m.nmErrImageType();
		else if (file.size > 5 * 1024 * 1024) problem = m.nmErrImageSize();
		if (problem) return clear();
		if (picked) URL.revokeObjectURL(picked);
		picked = URL.createObjectURL(file);
	}
</script>

<p class="title">{m.nmFieldAvatar()}</p>
{#if isPrivate}
	<div class="row">
		<ChannelAvatar {name} avatarUrl={picked ?? (stored ? storedUrl : null)} size="lg" />
		<label class="nm-pill">
			<IconImage class="size-4" aria-hidden="true" />{m.nmAvatarPick()}
			<input
				bind:this={input}
				type="file"
				name="avatarFile"
				accept="image/*"
				aria-describedby="nm-picture-about"
				onchange={(event) => pick(event.currentTarget.files?.[0])}
			/>
		</label>
		{#if picked || (stored && canRemove)}
			<button
				type="button"
				class="nm-pill"
				onclick={() => {
					if (picked) clear();
					else stored = '';
				}}
			>
				<IconTrash class="size-4" aria-hidden="true" />{m.nmAvatarRemove()}
			</button>
		{/if}
	</div>
	<input type="hidden" name="avatar" value={stored} />
	<p
		id="nm-picture-about"
		class={['about', problem && 'wrong']}
		role={problem ? 'alert' : undefined}
	>
		{problem || m.nmAvatarHint()}
	</p>
{:else}
	<p class="about">{m.nmAvatarPublic()}</p>
{/if}

<style>
	.title {
		margin-bottom: 0.35rem;
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--ink);
	}
	.row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.6rem;
	}
	label {
		position: relative;
		cursor: pointer;
	}
	label:has(:focus-visible) {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	input[type='file'] {
		position: absolute;
		inset: 0;
		opacity: 0;
		cursor: inherit;
	}
	input[type='file']::file-selector-button {
		cursor: inherit;
	}
	.about {
		margin-top: 0.4rem;
		font-size: 0.8rem;
		line-height: 1.4;
		color: var(--muted);
	}
	.title + .about {
		margin-top: 0;
	}
	.wrong {
		font-weight: 600;
		color: color-mix(in srgb, var(--color-error) 72%, var(--ink));
	}
</style>
