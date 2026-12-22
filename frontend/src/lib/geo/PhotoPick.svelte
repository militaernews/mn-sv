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
	<div class="chosen">
		<img src={photo.url} alt="" />
		<span>{photo.name}</span>
		<button
			type="button"
			aria-label={m.geoPhotoRemove()}
			title={m.geoPhotoRemove()}
			onclick={() => photo.close()}
		>
			<IconX aria-hidden="true" />
		</button>
	</div>
{:else if video}
	<div class="video">
		<!-- svelte-ignore a11y_media_has_caption -->
		<video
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
		<label>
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
			<span>{stamp(position)} / {stamp(length)}</span>
		</label>
		<div>
			<button type="button" class="ghost main" onclick={useFrame}>{m.geoFrameUse()}</button>
			<button type="button" class="ghost" onclick={forget}>{m.geoCancel()}</button>
		</div>
	</div>
{:else}
	<label
		class={['pick', over && 'over']}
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
		<IconPicture aria-hidden="true" />
		<strong>{m.geoPhotoPick()}</strong>
		<small>{m.geoPhotoPrivate()}</small>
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

<style>
	.pick {
		display: grid;
		justify-items: center;
		gap: 0.25rem;
		padding: 1.1rem 1rem;
		border: 1.5px dashed var(--line);
		border-radius: 1rem;
		text-align: center;
		cursor: pointer;
		transition:
			background-color 150ms,
			border-color 150ms;
	}
	.pick:is(:hover, .over, :focus-within) {
		border-color: var(--accent);
		background: var(--accent-soft);
	}
	.pick :global(svg) {
		width: 1.6rem;
		height: 1.6rem;
		color: var(--accent);
	}
	strong {
		font-size: 0.88rem;
	}
	small {
		color: var(--muted);
		font-size: 0.76rem;
		text-wrap: balance;
	}
	.chosen {
		display: flex;
		align-items: center;
		gap: 0.7rem;
		border: 1px solid var(--line);
		border-radius: 0.9rem;
		overflow: hidden;
	}
	.chosen img {
		width: 4.4rem;
		height: 3.2rem;
		object-fit: cover;
	}
	.chosen span {
		overflow: hidden;
		flex: 1;
		font-size: 0.82rem;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.chosen button {
		display: grid;
		width: 2.75rem;
		height: 2.75rem;
		flex: none;
		place-items: center;
	}
	.chosen button:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: -3px;
	}
	.video {
		display: grid;
		gap: 0.5rem;
	}
	video {
		width: 100%;
		max-height: 14rem;
		border-radius: 0.8rem;
		background: #0a1424;
	}
	.video label,
	.video div {
		display: flex;
		align-items: center;
		gap: 0.6rem;
	}
	.video label span {
		font-size: 0.76rem;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}
</style>
