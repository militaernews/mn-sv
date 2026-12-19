<script lang="ts">
	import DetailsModal from '#lib/viz/components/DetailsModal.svelte';
	import SearchResultCell from '#lib/viz/components/SearchResultCell.svelte';
	import ImageCropPicker from '#lib/viz/components/ImageCropPicker.svelte';
	import WelcomeTutorial from '#lib/viz/components/WelcomeTutorial.svelte';
	const browser = !import.meta.env.SSR;
	import IconSearch from '~icons/lucide/search';
	import IconImage from '~icons/lucide/image';
	import IconCrop from '~icons/lucide/crop';
	import IconX from '~icons/lucide/x';
	import { hitKey, proxyThumbs, type SearchHit } from '#lib/viz/SearchHit';
	import type { SearchHistoryEntry } from '#lib/viz/SearchHistoryEntry';
	import { errorMessage, filterByDate, textQuery } from '#lib/viz/search';
	import {
		authorizedExtensions,
		MAX_QUERY_CHARS,
		MAX_UPLOAD_BYTES,
		UPLOAD_TOO_LARGE_MESSAGE
	} from '#lib/viz/schema';
	import DateFilter from '#lib/viz/components/DateFilter.svelte';
	import CollectionSelector from '#lib/viz/components/CollectionSelector.svelte';
	import TagsInput from '#lib/viz/components/TagsInput.svelte';
	import Button from '#lib/viz/components/ui/Button.svelte';
	import IconButton from '#lib/viz/components/ui/IconButton.svelte';
	import { onMount, untrack } from 'svelte';
	import { superForm } from 'sveltekit-superforms/client';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { getTelegramWebApp, haptic, useMainButton } from '#lib/viz/telegram';

	let { data }: { data: any } = $props();
	// superForm is stateful: it keeps the initial form and never re-reads the prop.
	const { form } = superForm(untrack(() => data.form));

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
	// refresh would silently wipe. It is shrunk first: a full-size photo is
	// several MB, and it is decoded synchronously on the next load.
	async function persistImage(file: File) {
		if (!browser) return;
		try {
			const dataUrl = await shrinkImage(file);
			if (!dataUrl) return;
			localStorage.setItem(
				IMAGE_STORAGE_KEY,
				JSON.stringify({ name: file.name, type: 'image/webp', dataUrl })
			);
		} catch (error) {
			console.error('Failed to persist uploaded image:', error);
		}
	}

	/** The image as a small WebP data URL (longest side 1200 px), or null. */
	async function shrinkImage(file: File): Promise<string | null> {
		try {
			const bitmap = await createImageBitmap(file);
			const scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
			const canvas = document.createElement('canvas');
			canvas.width = Math.max(1, Math.round(bitmap.width * scale));
			canvas.height = Math.max(1, Math.round(bitmap.height * scale));
			const context = canvas.getContext('2d');
			if (!context) {
				bitmap.close();
				return null;
			}
			context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
			bitmap.close();
			return canvas.toDataURL('image/webp', 0.85);
		} catch {
			// Unsupported format or no canvas: keep nothing rather than the whole file.
			return null;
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
			const stored: unknown = JSON.parse(raw);
			if (!Array.isArray(stored)) return;
			const results: SearchHit[] = proxyThumbs(stored);
			if (results.length > 0) {
				searchResults = results;
				hasSearched = true;
			}
		} catch (error) {
			console.error('Failed to restore last search results:', error);
		}
	}

	// Restore once on mount. These write to the form store, so running them inside
	// an effect that also reads it would loop until Svelte aborts the page.
	onMount(() => {
		restoreImage();
		restoreSearchInputs();
		restoreLastResults();
	});

	// Re-persists search inputs whenever tags/dates change.
	$effect(() => {
		persistSearchInputs();
	});

	// Save search results to history
	async function saveToHistory(results: SearchHit[], searchParams?: Record<string, unknown>) {
		if (!browser || results.length === 0) return;

		try {
			// Only the count is kept: storing every hit's links made each search
			// re-serialise megabytes, and nothing reads them back.
			const historyEntry: SearchHistoryEntry = {
				id: crypto.randomUUID(),
				timestamp: Date.now(),
				results: results.length,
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
			const limitedHistory = updatedHistory.slice(0, 50);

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

			if (searchType === 'tags') {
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

			const hits: SearchHit[] = proxyThumbs(await response.json());
			const results = filterByDate(hits, $form.startDate, $form.endDate);
			searchResults = results;
			hasSearched = true;
			haptic(results.length > 0 ? 'success' : 'medium');
			persistLastResults(results);

			// Save to history
			await saveToHistory(results, {
				searchType,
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

	let detailsIndex = $state(0);

	const showModal = (index: number) => {
		detailsIndex = index;
		details = searchResults[index];
		detailsOpen = true;
		haptic('light');
	};

	const showAdjacent = (step: number) => {
		const next = detailsIndex + step;
		if (next < 0 || next >= searchResults.length) return;
		showModal(next);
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
	// Tag input and media upload are both visible at once; the backend only
	// supports one mode per request, so an attached image takes priority. Derived
	// rather than written to the form store from an effect: such a write re-ran
	// every effect reading $form and looped until Svelte aborted the page.
	const searchType = $derived<'image' | 'tags'>(hasImage ? 'image' : 'tags');
	const missingBoth = $derived(showValidationError && !hasImage && ($form.tags?.length || 0) === 0);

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
</script>

<svelte:head>
	<title>MN Viz</title>
</svelte:head>

<h1 class="sr-only">MN Viz</h1>

<div
	class="relative flex min-h-0 flex-1 flex-col overflow-y-auto"
	role="region"
	aria-label="MN Viz"
	ondragenter={handleDrag}
	ondragover={handleDrag}
	ondragleave={handleDrag}
	ondrop={handleDrop}
>
	{#if dragActive}
		<div
			class="pointer-events-none absolute inset-0 z-30 grid place-items-center bg-[var(--bg)]/80 p-6 backdrop-blur-sm"
		>
			<div class="rounded-2xl border-2 border-dashed border-[var(--accent)] px-8 py-10 text-center">
				<IconImage class="mx-auto size-8 text-[var(--accent)]" aria-hidden="true" />
				<p class="mt-2 text-sm font-bold text-[var(--strong)]">{m.vizDropHere()}</p>
				<p class="mt-1 text-xs text-[var(--muted)]">
					JPEG · PNG · WebP · GIF · max {Math.round(MAX_UPLOAD_BYTES / 1024 / 1024)} MB
				</p>
			</div>
		</div>
	{/if}

	<!-- Compact search bar, pinned while results scroll -->
	<div class="sticky top-0 z-20 border-b border-[var(--line)] bg-[var(--card)]">
		<div class="container mx-auto max-w-6xl px-4 py-3 sm:px-6">
			<p class="mb-2 text-sm text-[var(--muted)]">{m.vizText()}</p>
			<form onsubmit={handleSubmit} class="flex flex-col gap-2">
				<!-- Row 1: tag input, image upload, search - all in one row -->
				<div class="flex items-center gap-1.5 rounded-full">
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
				<div class="flex flex-wrap items-center gap-1.5">
					<div class="w-40 min-w-0 shrink-0 sm:w-56">
						<CollectionSelector
							bind:selectedCollection={$form.collection}
							collections={data.collections ?? []}
						/>
					</div>

					<div class="min-w-56 flex-1">
						<DateFilter bind:startDate={$form.startDate} bind:endDate={$form.endDate} />
					</div>
				</div>
			</form>
		</div>
	</div>

	<!-- Error -->
	{#if searchError}
		<div class="container mx-auto max-w-6xl px-4 py-4 sm:px-6">
			<div class="panel border-red-500/30 bg-red-950/40 px-4 py-3 text-sm text-red-300">
				{searchError}
			</div>
		</div>
	{/if}

	<!-- Results -->
	{#if isSearching}
		<div class="container mx-auto max-w-6xl px-4 py-16 sm:px-6">
			<div class="flex items-center justify-center gap-2 text-base-content/70">
				<span class="loading loading-md loading-spinner text-primary"></span>
				<span class="text-sm">Searching…</span>
			</div>
		</div>
	{:else if searchResults.length > 0}
		<div class="fade_in container mx-auto max-w-6xl px-4 py-4 sm:px-6">
			<div class="mb-3 flex items-center justify-between gap-2">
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
		<div class="container mx-auto max-w-6xl px-4 py-16 sm:px-6">
			<div class="mx-auto max-w-md panel-muted p-12 text-center">
				<IconSearch class="mx-auto size-10 opacity-20" aria-hidden="true" />
				<h3 class="mt-4 text-lg text-base-content">No matches found</h3>
				<p class="mt-2 text-sm text-base-content/60">
					Try different tags, a wider date range, or another image.
				</p>
			</div>
		</div>
	{:else}
		<div class="container mx-auto max-w-6xl px-4 py-16 sm:px-6">
			<div class="mx-auto max-w-md panel-muted p-12 text-center">
				<IconSearch class="mx-auto size-10 opacity-20" aria-hidden="true" />
				<h3 class="mt-4 text-lg text-base-content">Start a search</h3>
				<p class="mt-2 text-sm text-base-content/60">
					Type a tag such as a vehicle or place, or drop a photo to find similar visuals.
				</p>
			</div>
		</div>
	{/if}

	<DetailsModal
		{details}
		bind:open={detailsOpen}
		{historyAllowed}
		index={detailsIndex}
		total={searchResults.length}
		onPrevious={() => showAdjacent(-1)}
		onNext={() => showAdjacent(1)}
	/>
	<ImageCropPicker
		bind:open={cropPickerOpen}
		file={cropSourceFile}
		onConfirm={handleCropConfirm}
		onCancel={handleCropCancel}
	/>
	<WelcomeTutorial />
</div>
