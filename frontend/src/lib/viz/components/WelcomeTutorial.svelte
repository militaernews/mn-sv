<script lang="ts">
	const browser = !import.meta.env.SSR;
	import BottomSheet from '#lib/viz/components/BottomSheet.svelte';
	import Button from '#lib/viz/components/ui/Button.svelte';
	import IconImage from '~icons/lucide/image';
	import IconTag from '~icons/lucide/tag';
	import IconCrop from '~icons/lucide/crop';
	import IconCalendar from '~icons/lucide/calendar-days';
	import IconLayers from '~icons/lucide/layers';

	const STORAGE_KEY = 'welcome_tutorial_seen_v1';

	let open = $state(false);

	$effect(() => {
		if (browser && !localStorage.getItem(STORAGE_KEY)) {
			open = true;
		}
	});

	function dismiss() {
		open = false;
		if (browser) localStorage.setItem(STORAGE_KEY, '1');
	}
</script>

<BottomSheet bind:open title="Welcome">
	<div class="space-y-4">
		<p class="text-sm text-base-content/80">
			Search the visual archive by keyword or by a reference image.
		</p>
		<ul class="space-y-3 text-sm text-base-content/80">
			<li class="flex gap-3">
				<IconTag class="h-5 w-5 shrink-0 text-primary" />
				<span>
					Type one or more keywords and press <strong class="text-base-content">Enter</strong> after each
					- that is your tag search.
				</span>
			</li>
			<li class="flex gap-3">
				<IconImage class="h-5 w-5 shrink-0 text-primary" />
				<span>
					Or upload or drop a picture: each result links to the earliest original post and its
					backup copy.
				</span>
			</li>
			<li class="flex gap-3">
				<IconCrop class="h-5 w-5 shrink-0 text-primary" />
				<span>After picking an image, drag the box over the exact area you want to search by.</span>
			</li>
			<li class="flex gap-3">
				<IconLayers class="h-5 w-5 shrink-0 text-primary" />
				<span>
					Pick a collection to search one archive only - each pill shows how many items it holds.
				</span>
			</li>
			<li class="flex gap-3">
				<IconCalendar class="h-5 w-5 shrink-0 text-primary" />
				<span>
					Optionally narrow results to a date range, then tap
					<strong class="text-base-content">Search</strong>.
				</span>
			</li>
		</ul>
		<Button variant="primary" block onclick={dismiss}>Got it</Button>
	</div>
</BottomSheet>
