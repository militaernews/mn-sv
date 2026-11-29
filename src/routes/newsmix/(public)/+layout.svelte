<!-- /src/routes/(public)/+layout.svelte -->
<script lang="ts">
	// @ts-nocheck - migrated from the standalone Newsmix app.
	let { children } = $props();
</script>

<div class="w-full max-w-lg p-8">
	{@render children()}
</div>
