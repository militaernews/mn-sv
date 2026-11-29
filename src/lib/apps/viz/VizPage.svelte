<script lang="ts">
	import DetailsModal from '#viz/component/DetailsModal.svelte';
	import SearchResultCell from '#viz/component/SearchResultCell.svelte';
	import ImageCropPicker from '#viz/component/ImageCropPicker.svelte';
	import WelcomeTutorial from '#viz/component/WelcomeTutorial.svelte';
	const browser = !import.meta.env.SSR;
	import IconSearch from '~icons/lucide/search';
	import IconImage from '~icons/lucide/image';
	import IconCrop from '~icons/lucide/crop';
	import IconX from '~icons/lucide/x';
	import { hitKey, type SearchHit } from '#viz/SearchHit';
	import type { SearchHistoryEntry } from '#viz/SearchHistoryEntry';
	import { errorMessage, filterByDate, textQuery } from '#viz/search';
	import {
		authorizedExtensions,
		MAX_QUERY_CHARS,
		MAX_UPLOAD_BYTES,
		UPLOAD_TOO_LARGE_MESSAGE
	} from './schema';
	import DateFilter from '#viz/component/DateFilter.svelte';
	import CollectionSelector from '#viz/component/CollectionSelector.svelte';
	import TagsInput from '#viz/component/TagsInput.svelte';
	import Button from '#viz/component/ui/Button.svelte';
	import IconButton from '#viz/component/ui/IconButton.svelte';
	import { superForm } from 'sveltekit-superforms/client';
	import { getTelegramWebApp, haptic, useMainButton } from '#viz/telegram';

	let { data }: { data: any } = $props();
	const { form } = superForm(data.form);

	// Search state using runes
	let searchResults = $state<SearchHit[]>([]);
	let hasSearched = $state(false);
	let isSearching = $state(false);
	let searchError = $state<string | null>(null);

	// UI state
	let dragActive = $state(false);
	let isLoading = $state(false);
	let fileInput: HTMLInputElement;
	let tagInput = $state('');
	let tagInputElement = $state<HTMLInputElement>();
	let detailsOpen = $state(false);
	let details: SearchHit | null = $state(null);
	let cropPickerOpen = $state(false);
	let rawImageFile: File | null = $state(null);

	// Local storage keys (results keys bumped when the result shape changed to SearchHit)
	const HISTORY_STORAGE_KEY = 'search_history_v3';
	const IMAGE_STORAGE_KEY = 'last_uploaded_image';
	const SEARCH_INPUTS_STORAGE_KEY = 'search_inputs_v1';
	const LAST_RESULTS_STORAGE_KEY = 'last_search_results_v2';

	function fileToDataUrl(file: File): Promise<string> {
		return new Promise((resolve, reject) => {
			const reader = new FileReader();
			reader.onload = () => resolve(reader.result as string);
			reader.onerror = reject;
			reader.readAsDataURL(file);
		});
	}

	/** Empty string when no collection is selected, so it drops out of the query string. */
	function collectionQuery(collection: string | undefined): string {
		return collection ? `?collection=${encodeURIComponent(collection)}` : '';
	}

	function dataUrlToFile(dataUrl: string, name: string, type: string): File {
		const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
		const binary = atob(base64);
		const bytes = new Uint8Array(binary.length);
		for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
		return new File([bytes], name, { type });
	}

	// Keeps the last picked image around (e.g. across a reload) so it isn't
	// lost - image search inputs are otherwise the one piece of form state a
	// refresh would silently wipe.
	async function persistImage(file: File) {
		if (!browser) return;
		try {
			const dataUrl = await fileToDataUrl(file);
			localStorage.setItem(
				IMAGE_STORAGE_KEY,
				JSON.stringify({ name: file.name, type: file.type, dataUrl })
			);
		} catch (error) {
			console.error('Failed to persist uploaded image:', error);
		}
	}

	function restoreImage() {
		if (!browser) return;
		try {
			const raw = localStorage.getItem(IMAGE_STORAGE_KEY);
			if (!raw) return;
			const { name, type, dataUrl } = JSON.parse(raw);
			$form.image = dataUrlToFile(dataUrl, name, type);
		} catch (error) {
			console.error('Failed to restore uploaded image:', error);
		}
	}

	function clearImage() {
		$form.image = undefined;
		if (browser) localStorage.removeItem(IMAGE_STORAGE_KEY);
	}

	// Keeps the tag/date inputs around across a reload, same as the uploaded
	// image.
	function persistSearchInputs() {
		if (!browser) return;
		try {
			localStorage.setItem(
				SEARCH_INPUTS_STORAGE_KEY,
				JSON.stringify({
					tags: $form.tags ?? [],
					startDate: $form.startDate?.toISOString() ?? null,
					endDate: $form.endDate?.toISOString() ?? null,
					collection: $form.collection ?? null
				})
			);
		} catch (error) {
			console.error('Failed to persist search inputs:', error);
		}
	}

	function restoreSearchInputs() {
		if (!browser) return;
		try {
			const raw = localStorage.getItem(SEARCH_INPUTS_STORAGE_KEY);
			if (!raw) return;
			const inputs = JSON.parse(raw);
			if (inputs.tags?.length) $form.tags = inputs.tags;
			if (inputs.startDate) $form.startDate = new Date(inputs.startDate);
			if (inputs.endDate) $form.endDate = new Date(inputs.endDate);
			if (inputs.collection) $form.collection = inputs.collection;
		} catch (error) {
			console.error('Failed to restore search inputs:', error);
		}
	}

	// Keeps the last result grid around across a reload too, so the page isn't
	// blank again until the next search.
	function persistLastResults(results: SearchHit[]) {
		if (!browser) return;
		try {
			localStorage.setItem(LAST_RESULTS_STORAGE_KEY, JSON.stringify(results));
		} catch (error) {
			console.error('Failed to persist last search results:', error);
		}
	}

	function restoreLastResults() {
		if (!browser) return;
		try {
			const raw = localStorage.getItem(LAST_RESULTS_STORAGE_KEY);
			if (!raw) return;
			const results: SearchHit[] = JSON.parse(raw);
			if (results.length > 0) {
				searchResults = results;
				hasSearched = true;
			}
		} catch (error) {
			console.error('Failed to restore last search results:', error);
		}
	}

	// Gates the hero-mode CSS transition (see markup below): stays false
	// through the initial restore so a page load that already has cached
	// results jumps straight to the compact layout instead of visibly
	// animating hero -> compact. Flips true a frame later so the collapse
	// still animates once a real search starts.
	let readyForTransition = $state(false);

	$effect(() => {
		restoreImage();
		restoreSearchInputs();
		restoreLastResults();
		requestAnimationFrame(() => {
			readyForTransition = true;
		});
	});

	// Re-persists search inputs whenever tags/dates change.
	$effect(() => {
		persistSearchInputs();
	});

	// Save search results to history
	async function saveToHistory(results: SearchHit[], searchParams?: Record<string, unknown>) {
		if (!browser || results.length === 0) return;

		try {
			// Results only hold thumbnail URLs, so history entries stay small.
			const historyEntry: SearchHistoryEntry = {
				id: crypto.randomUUID(),
				timestamp: Date.now(),
				results,
				searchParams: {
					...searchParams,
					tags: $form.tags ?? [],
					startDate: $form.startDate?.toISOString() ?? '',
					endDate: $form.endDate?.toISOString() ?? '',
					collection: $form.collection ?? ''
				}
			};

			const existingHistory = JSON.parse(localStorage.getItem(HISTORY_STORAGE_KEY) || '[]');
			const updatedHistory = [historyEntry, ...existingHistory];
			const limitedHistory = updatedHistory.slice(0, 100);

			localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(limitedHistory));
			console.log('Search saved to history:', historyEntry.id);
		} catch (error) {
			console.error('Failed to save to history:', error);
		}
	}

	// Client-side search function
	async function performSearch() {
		if (!browser) return;

		isSearching = true;
		searchError = null;

		try {
			let response: Response;

			if ($form.searchType === 'tags') {
				const q = textQuery($form.tags ?? []);
				if (!q) {
					throw new Error('No tags provided for tag search');
				}
				if (q.length > MAX_QUERY_CHARS) {
					throw new Error(`Tags must be at most ${MAX_QUERY_CHARS} characters in total`);
				}

				response = await fetch(`/viz/api/search/text${collectionQuery($form.collection)}`, {
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({ q })
				});
			} else {
				const upload = $form.image;
				if (!upload) {
					throw new Error('No image provided for image search');
				}
				if (upload.size > MAX_UPLOAD_BYTES) {
					throw new Error(UPLOAD_TOO_LARGE_MESSAGE);
				}

				const body = new FormData();
				body.append('file', upload);

				response = await fetch(`/viz/api/search/image${collectionQuery($form.collection)}`, {
					method: 'POST',
					body
				});
			}

			if (!response.ok) {
				throw new Error(`Search failed: ${await errorMessage(response)}`);
			}

			const hits: SearchHit[] = await response.json();
			const results = filterByDate(hits, $form.startDate, $form.endDate);
			searchResults = results;
			hasSearched = true;
			haptic(results.length > 0 ? 'success' : 'medium');
			persistLastResults(results);

			// Save to history
			await saveToHistory(results, {
				searchType: $form.searchType,
				imageFileName: $form.image?.name || ''
			});
		} catch (error) {
			searchError = error instanceof Error ? error.message : 'Search failed';
			haptic('error');
		} finally {
			isSearching = false;
		}
	}

	// Handle form submission
	let showValidationError = $state(false);

	async function handleSubmit(event: Event) {
		event.preventDefault();
		if (!canSearch()) {
			showValidationError = true;
			return;
		}
		showValidationError = false;
		await performSearch();
	}

	const showModal = (index: number) => {
		details = searchResults[index];
		detailsOpen = true;
		haptic('light');
	};

	// Only images can be searched; they go through the crop picker first.
	function acceptFile(file: File) {
		if (!(authorizedExtensions as readonly string[]).includes(file.type)) {
			searchError = 'Please select a JPEG, PNG, WebP or GIF image.';
			if (fileInput) fileInput.value = '';
			haptic('error');
			return;
		}
		searchError = null;
		rawImageFile = file;
		cropPickerOpen = true;
	}

	function handleFileChange(event: Event) {
		const target = event.target as HTMLInputElement;
		const file = target.files?.[0];
		if (file) acceptFile(file);
	}

	function handleDrag(e: DragEvent) {
		e.preventDefault();
		e.stopPropagation();
		dragActive = e.type === 'dragenter' || e.type === 'dragover';
	}

	function handleDrop(e: DragEvent) {
		e.preventDefault();
		e.stopPropagation();
		dragActive = false;

		const file = e.dataTransfer?.files?.[0];
		if (file) {
			const dt = new DataTransfer();
			dt.items.add(file);
			fileInput.files = dt.files;
			acceptFile(file);
		}
	}

	function initiateImageUpload() {
		if (!isLoading && !isSearching) {
			fileInput.click();
		}
	}

	// The picker crops the raw upload down to the area the user wants to
	// search by, Google-Lens style, before it becomes the actual search image.
	function handleCropConfirm(croppedFile: File) {
		$form.image = croppedFile;
		persistImage(croppedFile);
		cropPickerOpen = false;
	}

	function handleCropCancel() {
		cropPickerOpen = false;
		if (!$form.image) {
			rawImageFile = null;
			if (fileInput) fileInput.value = '';
		}
	}

	function addTag() {
		const trimmedTag = tagInput.trim();
		if (trimmedTag && !($form.tags || []).includes(trimmedTag)) {
			$form.tags = [...($form.tags || []), trimmedTag];
			tagInput = '';
			haptic('light');
			setTimeout(() => tagInputElement?.focus(), 0);
		}
	}

	function removeTag(tagToRemove: string) {
		$form.tags = ($form.tags || []).filter((tag: string) => tag !== tagToRemove);
		setTimeout(() => tagInputElement?.focus(), 0);
	}

	function handleTagKeydown(e: KeyboardEvent) {
		if (e.key === 'Enter' || e.key === ',') {
			e.preventDefault();
			addTag();
		} else if (e.key === 'Backspace' && tagInput === '' && ($form.tags?.length || 0) > 0) {
			e.preventDefault();
			const tags = $form.tags || [];
			removeTag(tags[tags.length - 1]);
		}
	}

	// Derived reactive values using runes
	const hasImage = $derived(!!$form.image);
	const selectedFileName = $derived($form.image?.name || '');
	// Falls back to the already-cropped image so "adjust crop" still works
	// after a reload, when only the cropped result was persisted.
	const cropSourceFile = $derived(rawImageFile ?? $form.image ?? null);

	// Tag input and media upload sit side by side now (no mode toggle) - either
	// one satisfies search readiness.
	const canSearch = $derived(() => hasImage || ($form.tags?.length || 0) > 0);
	const missingBoth = $derived(showValidationError && !hasImage && ($form.tags?.length || 0) === 0);

	// True only while there's nothing to show yet - no restored last-search
	// results, and no search in flight. Drives the centered "hero" placement;
	// it collapses (see the spacer below) the moment a search starts.
	const heroMode = $derived(!hasSearched && !isSearching);

	let inTelegram = $state(false);
	let historyAllowed = $state(false);
	$effect(() => {
		if (browser) inTelegram = !!getTelegramWebApp();
	});

	$effect(() => {
		if (!browser) return;
		fetch('/api/usage')
			.then((response) => response.json())
			.then((data: { access?: { plan?: string } }) => {
				historyAllowed = ['max', 'editor', 'admin'].includes(data.access?.plan ?? '');
			})
			.catch(() => (historyAllowed = false));
	});

	// Inside Telegram, drive the native MainButton instead of our own submit
	// button - the search action then looks and feels like a normal Telegram
	// UI element rather than a website button.
	$effect(() => {
		if (!browser || !getTelegramWebApp()) return;

		return useMainButton({
			text: isSearching ? 'Searching…' : 'Search',
			enabled: canSearch() && !isSearching,
			loading: isSearching,
			onClick: performSearch
		});
	});

	// Tag input and media upload are both visible at once; the backend only
	// supports one mode per request, so an attached image takes priority.
	$effect(() => {
		if (hasImage) {
			$form.searchType = 'image';
		} else if (($form.tags?.length || 0) > 0) {
			$form.searchType = 'tags';
		}
	});
</script>

<svelte:head>
	<title>MN Viz</title>
</svelte:head>

<div class="min-h-screen">
	<!-- Hero spacer: pushes the sticky search bar down to roughly mid-screen
	     when there's nothing to show yet, then quickly collapses to 0 the
	     moment a search starts, so the bar reads as sliding up into place. -->
	<div
		class="overflow-hidden {readyForTransition
			? 'transition-[height] duration-150 ease-in'
			: ''} {heroMode ? 'h-[26vh] sm:h-[32vh]' : 'h-0'}"
	>
		<div class="flex h-full flex-col items-center justify-end px-4 pb-8 text-center">
			<img
				src="/img/viz.svg"
				alt=""
				width="96"
				height="96"
				class="mb-4 size-20 rounded-full sm:size-24"
			/>
			<h1 class="editorial-title text-4xl text-base-content sm:text-5xl">MN Viz</h1>
			<p class="mt-3 text-sm text-base-content/60">Search by tags or a reference image.</p>
		</div>
	</div>

	<!-- Header: mix-sv-style compact search bar (pill inputs, tight rows) -->
	<div class="sticky top-0 z-20 border-b border-base-content/15 bg-base-100">
		<div
			class="container mx-auto max-w-7xl px-3 {heroMode ? 'py-6' : 'py-2'} {readyForTransition
				? 'transition-[padding] duration-150 ease-in'
				: ''}"
		>
			<form onsubmit={handleSubmit} class="flex flex-col gap-2">
				<!-- Row 1: tag input, image upload, search - all in one row -->
				<div
					class="flex items-center gap-1.5 rounded-full transition-shadow {dragActive
						? 'ring-2 ring-primary'
						: ''}"
					ondragenter={handleDrag}
					ondragover={handleDrag}
					ondragleave={handleDrag}
					ondrop={handleDrop}
				>
					<div class="min-w-0 flex-1">
						<TagsInput
							tags={$form.tags || []}
							bind:tagInput
							bind:tagInputElement={tagInputElement!}
							onAddTag={addTag}
							onRemoveTag={removeTag}
							onTagKeydown={handleTagKeydown}
							invalid={missingBoth}
						/>
					</div>

					<div class="relative shrink-0">
						<IconButton
							type="button"
							size="lg"
							icon={hasImage ? IconCrop : IconImage}
							label={hasImage
								? `Adjust image crop (${selectedFileName})`
								: 'Upload an image to search'}
							variant={hasImage ? 'primary' : 'subtle'}
							onclick={() => (hasImage ? (cropPickerOpen = true) : initiateImageUpload())}
							style={missingBoth ? 'box-shadow: 0 0 0 2px var(--color-error)' : undefined}
						/>
						{#if hasImage}
							<button
								type="button"
								onclick={(e) => {
									e.stopPropagation();
									clearImage();
								}}
								class="absolute -top-1 -right-1 flex size-4 items-center justify-center rounded-full bg-error text-error-content"
								aria-label="Remove image"
							>
								<IconX class="size-3" aria-hidden="true" />
							</button>
						{/if}
					</div>

					<input
						bind:this={fileInput}
						type="file"
						accept={authorizedExtensions.join(',')}
						class="hidden"
						onchange={handleFileChange}
					/>

					{#if !inTelegram}
						<Button
							type="submit"
							size="lg"
							shape="circle"
							disabled={isSearching}
							loading={isSearching}
							icon={IconSearch}
							aria-label="Search"
						/>
					{/if}
				</div>
				{#if showValidationError && missingBoth}
					<p class="-mt-1 text-xs text-red-400">Add a tag or upload an image to search.</p>
				{/if}

				<!-- Row 2: collection + date range (applied to the results' post dates) -->
				<div class="flex items-center gap-1.5">
					<div class="w-40 min-w-0 shrink-0 sm:w-56">
						<CollectionSelector
							bind:selectedCollection={$form.collection}
							collections={data.collections ?? []}
						/>
					</div>

					<div class="min-w-0 flex-1">
						<DateFilter bind:startDate={$form.startDate} bind:endDate={$form.endDate} />
					</div>
				</div>
			</form>
		</div>
	</div>

	<!-- Error -->
	{#if searchError}
		<div class="container mx-auto max-w-7xl px-4 py-4">
			<div class="panel border-red-500/30 bg-red-950/40 px-4 py-3 text-sm text-red-300">
				{searchError}
			</div>
		</div>
	{/if}

	<!-- Results -->
	{#if isSearching}
		<div class="container mx-auto max-w-7xl px-4 py-16">
			<div class="flex items-center justify-center gap-2 text-base-content/70">
				<span class="loading loading-md loading-spinner text-primary"></span>
				<span class="text-sm">Searching…</span>
			</div>
		</div>
	{:else if searchResults.length > 0}
		<div class="fade_in container mx-auto max-w-7xl px-4 py-4">
			<div class="mb-3 flex items-center justify-between">
				<div class="text-sm text-base-content/70">
					Found {searchResults.length} result{searchResults.length === 1 ? '' : 's'}
				</div>
			</div>
			<div
				class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5"
			>
				{#each searchResults as result, index (hitKey(result))}
					<SearchResultCell {result} onclick={() => showModal(index)} />
				{/each}
			</div>
		</div>
	{:else if hasSearched}
		<div class="container mx-auto max-w-7xl px-4 py-16">
			<div class="panel-muted mx-auto max-w-md p-12 text-center">
				<IconSearch class="mx-auto size-10 opacity-20" aria-hidden="true" />
				<h3 class="editorial-title mt-4 text-lg text-base-content">No matches found</h3>
				<p class="mt-2 text-sm text-base-content/60">
					Try different tags, a wider date range, or another image.
				</p>
			</div>
		</div>
	{/if}

	<DetailsModal {details} bind:open={detailsOpen} {historyAllowed} />
	<ImageCropPicker
		bind:open={cropPickerOpen}
		file={cropSourceFile}
		onConfirm={handleCropConfirm}
		onCancel={handleCropCancel}
	/>
	<WelcomeTutorial />
</div>
