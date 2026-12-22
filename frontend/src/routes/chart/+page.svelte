<script lang="ts">
	import AppTheme from '#lib/AppTheme.svelte';
	import ChartPage from '#lib/chart/ChartPage.svelte';
	import { localeState } from '#lib/locale.svelte.js';

	let { data } = $props();
</script>

<AppTheme>
	{#key localeState.value}
		<ChartPage canSvgExport={data.canSvgExport} />
	{/key}
</AppTheme>
