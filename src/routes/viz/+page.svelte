<script lang="ts">
	import AppTheme from '#lib/AppTheme.svelte';
	import AppGate from '#lib/AppGate.svelte';
	import VizPage from '#lib/apps/viz/VizPage.svelte';

	let { data }: { data: any } = $props();
</script>

<AppTheme>
	<AppGate app="viz">
		<VizPage {data} />
	</AppGate>
</AppTheme>
