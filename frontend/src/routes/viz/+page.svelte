<script lang="ts">
	import AppTheme from '#lib/AppTheme.svelte';
	import VizPage from '#lib/viz/VizPage.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
</script>

<AppTheme>
	<VizPage collections={data.collections} />
</AppTheme>
