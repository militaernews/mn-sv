<script lang="ts">
	import AppTheme from '#lib/AppTheme.svelte';
	import ChartPage from '#lib/chart/ChartPage.svelte';

	let { data } = $props();
</script>

<AppTheme>
	<ChartPage canSvgExport={data.canSvgExport} />
</AppTheme>
