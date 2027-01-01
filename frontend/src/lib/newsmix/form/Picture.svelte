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
	}
	let {
		name,
		isPrivate,
		stored = $bindable(''),
		storedUrl,
		picked = $bindable(null)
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

<p class="mb-[0.35rem] text-sm font-semibold text-ink">{m.nmFieldAvatar()}</p>
{#if isPrivate}
	<div class="flex flex-wrap items-center gap-[0.6rem]">
		<ChannelAvatar {name} avatarUrl={picked ?? (stored ? storedUrl : null)} size="lg" />
		<label
			class="btn h-auto min-h-11 flex-none relative cursor-pointer rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent aria-pressed:border-accent aria-pressed:bg-accent-soft active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent"
		>
			<IconImage class="size-4" aria-hidden="true" />{m.nmAvatarPick()}
			<input
				bind:this={input}
				type="file"
				name="avatarFile"
				class="absolute inset-0 cursor-[inherit] opacity-0 file:cursor-[inherit]"
				accept="image/*"
				aria-describedby="nm-picture-about"
				onchange={(event) => pick(event.currentTarget.files?.[0])}
			/>
		</label>
		{#if picked || stored}
			<button
				type="button"
				class="btn h-auto min-h-11 flex-none rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent aria-pressed:border-accent aria-pressed:bg-accent-soft active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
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
		class={[
			'mt-[0.4rem] text-[0.8rem] leading-[1.4]',
			problem
				? 'font-semibold text-[color-mix(in_srgb,var(--color-error)_72%,var(--ink))]'
				: 'text-muted'
		]}
		role={problem ? 'alert' : undefined}
	>
		{problem || m.nmAvatarHint()}
	</p>
{:else}
	<p class="text-[0.8rem] leading-[1.4] text-muted">{m.nmAvatarPublic()}</p>
{/if}
