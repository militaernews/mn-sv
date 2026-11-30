<script lang="ts">
	/** Shared shell for the app subpages: the site's fonts and the daisyUI theme mapped to them. */
	let { children } = $props();
</script>

<div data-mn-app data-theme="mn" class="min-h-screen bg-[var(--bg)] text-[var(--ink)]">
	{@render children()}
</div>
