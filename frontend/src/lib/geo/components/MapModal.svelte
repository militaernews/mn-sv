<script lang="ts">
	import FluentEmojiPlus from '~icons/lucide/plus';

	const {
		showModal,
		mapName,
		mapUrl,
		onAddMap,
		onClose,
		onUpdateMapName,
		onUpdateMapUrl
	}: {
		showModal: boolean;
		mapName: string;
		mapUrl: string;
		onAddMap: () => void;
		onClose: () => void;
		onUpdateMapName: (name: string) => void;
		onUpdateMapUrl: (url: string) => void;
	} = $props();
</script>

{#if showModal}
	<div class="modal-open modal">
		<div class="modal-box w-11/12 max-w-md">
			<div class="mb-6 flex items-center gap-3">
				<FluentEmojiPlus class="size-5" />
				<h3 class="text-xl font-bold">Add Custom Map</h3>
			</div>

			<div class="space-y-4">
				<div class="form-control">
					<span class="label">
						<span class="label-text font-medium">Map Name</span>
					</span>
					<input
						type="text"
						aria-label="Map Name"
						placeholder="e.g., My Custom Map"
						class="input-bordered input w-full focus:input-primary"
						value={mapName}
						oninput={(e) => onUpdateMapName(e.currentTarget.value)}
					/>
				</div>

				<div class="form-control">
					<span class="label">
						<span class="label-text font-medium">Map URL</span>
						<span class="label-text-alt text-base-content/60">Embed or iframe URL</span>
					</span>
					<input
						type="url"
						aria-label="Map URL"
						placeholder="https://example.com/map/embed"
						class="input-bordered input w-full focus:input-primary"
						value={mapUrl}
						oninput={(e) => onUpdateMapUrl(e.currentTarget.value)}
					/>
				</div>
			</div>

			<div class="modal-action mt-8">
				<button class="btn btn-ghost" onclick={onClose}>Cancel</button>
				<button class="btn btn-primary" onclick={onAddMap}> Add Map </button>
			</div>
		</div>
		<form method="dialog" class="modal-backdrop">
			<button type="button" onclick={onClose}>close</button>
		</form>
	</div>
{/if}
