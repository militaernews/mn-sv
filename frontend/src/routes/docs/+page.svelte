<script lang="ts">
	import DocsIndex from '#lib/DocsIndex.svelte';

	let { data } = $props();
</script>

<DocsIndex nav={data.nav} />
