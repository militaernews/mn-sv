<script lang="ts">
	/** Takes a photo, or one frame of a video, from a file, a drop or the clipboard. */
	import { m } from '#lib/paraglide/messages.js';
	import { toasts } from '#lib/toast.svelte.js';
	import { toBlob } from '#lib/saveFile.js';
	import IconPicture from '~icons/lucide/image-plus';
	import IconX from '~icons/lucide/x';
	import { photo } from './photo.svelte.js';

	let video = $state('');
	let videoName = '';
	let player = $state<HTMLVideoElement>();
	let length = $state(0);
	let position = $state(0);
	let over = $state(false);

	const forget = () => {
		if (video) URL.revokeObjectURL(video);
		video = '';
	};
	$effect(() => forget);

	async function take(file: File | null | undefined) {
		if (!file) return;
		if (file.type.startsWith('video/')) {
			forget();
			videoName = file.name;
			video = URL.createObjectURL(file);
			return;
		}
		if (await photo.open(file, file.name)) forget();
		else toasts.show(m.geoPhotoBad(), { tone: 'error' });
	}
	async function useFrame() {
		if (!player?.videoWidth) return;
		const canvas = document.createElement('canvas');
		canvas.width = player.videoWidth;
		canvas.height = player.videoHeight;
		canvas.getContext('2d')?.drawImage(player, 0, 0);
		await photo.open(await toBlob(canvas), `${videoName} · ${stamp(position)}`);
		forget();
	}
	const stamp = (seconds: number) =>
		`${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

	function onpaste(event: ClipboardEvent) {
		const file = [...(event.clipboardData?.files ?? [])].find((entry) =>
			entry.type.startsWith('image/')
		);
		if (!file) return;
		event.preventDefault();
		void take(file);
	}
</script>

<svelte:window {onpaste} />

{#if photo.image}
	<div
		class="chosen flex items-center gap-[0.7rem] overflow-hidden rounded-[0.9rem] border border-line"
	>
		<img class="h-[3.2rem] w-[4.4rem] object-cover" src={photo.url} alt="" />
		<span class="flex-1 truncate text-[0.82rem]">{photo.name}</span>
		<button
			type="button"
			class="grid size-11 flex-none place-items-center focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-[-3px]"
			aria-label={m.geoPhotoRemove()}
			title={m.geoPhotoRemove()}
			onclick={() => photo.close()}
		>
			<IconX aria-hidden="true" />
		</button>
	</div>
{:else if video}
	<div class="video grid gap-2">
		<!-- svelte-ignore a11y_media_has_caption -->
		<video
			class="max-h-56 w-full rounded-[0.8rem] bg-[#0a1424]"
			bind:this={player}
			src={video}
			preload="auto"
			playsinline
			muted
			onloadedmetadata={() => {
				length = Number.isFinite(player!.duration) ? player!.duration : 0;
				player!.currentTime = position = Math.min(length / 2, 10);
			}}
			onerror={() => {
				forget();
				toasts.show(m.geoPhotoBad(), { tone: 'error' });
			}}
		></video>
		<label class="flex items-center gap-[0.6rem]">
			<input
				type="range"
				class="range range-xs"
				min="0"
				max={length}
				step="0.04"
				bind:value={position}
				aria-label={m.geoFramePosition()}
				oninput={() => player && (player.currentTime = position)}
			/>
			<span class="text-[0.76rem] whitespace-nowrap tabular-nums"
				>{stamp(position)} / {stamp(length)}</span
			>
		</label>
		<div class="flex items-center gap-[0.6rem]">
			<button type="button" class="ghost main" onclick={useFrame}>{m.geoFrameUse()}</button>
			<button type="button" class="ghost" onclick={forget}>{m.geoCancel()}</button>
		</div>
	</div>
{:else}
	<label
		class={[
			'pick grid cursor-pointer justify-items-center gap-1 rounded-2xl border-[1.5px] border-dashed px-4 py-[1.1rem] text-center transition-[background-color,border-color] duration-150 ease-[ease] hover:border-accent hover:bg-accent-soft focus-within:border-accent focus-within:bg-accent-soft',
			over ? 'over border-accent bg-accent-soft' : 'border-line'
		]}
		ondragover={(event) => {
			event.preventDefault();
			over = true;
		}}
		ondragleave={() => (over = false)}
		ondrop={(event) => {
			event.preventDefault();
			event.stopPropagation();
			over = false;
			void take(event.dataTransfer?.files[0]);
		}}
	>
		<IconPicture class="size-[1.6rem] text-accent" aria-hidden="true" />
		<strong class="text-[0.88rem]">{m.geoPhotoPick()}</strong>
		<small class="text-balance text-[0.76rem] text-muted">{m.geoPhotoPrivate()}</small>
		<input
			type="file"
			class="sr-only"
			accept="image/*,video/*"
			onchange={(event) => {
				void take(event.currentTarget.files?.[0]);
				event.currentTarget.value = '';
			}}
		/>
	</label>
{/if}
