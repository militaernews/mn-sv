<script lang="ts">
	import AppTheme from '#lib/AppTheme.svelte';
	import AppGate from '#lib/AppGate.svelte';
	import GeoPage from '#lib/apps/geo/GeoPage.svelte';
</script>

<AppTheme>
	<AppGate app="geo">
		<GeoPage />
	</AppGate>
</AppTheme>
