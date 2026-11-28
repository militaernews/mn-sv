<script lang="ts">
	import AppTheme from '#lib/AppTheme.svelte';
	import VizPage from '#lib/apps/viz/VizPage.svelte';

	let { data }: { data: any } = $props();
</script>

<AppTheme>
	<VizPage {data} />
</AppTheme>
