<script lang="ts">
	import AppTheme from '#lib/AppTheme.svelte';
	import AppGate from '#lib/AppGate.svelte';
	import ChartsPage from '#lib/apps/charts/ChartsPage.svelte';
</script>

<AppTheme>
	<AppGate app="charts">
		<ChartsPage />
	</AppGate>
</AppTheme>
