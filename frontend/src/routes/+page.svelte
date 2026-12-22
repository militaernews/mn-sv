<script lang="ts">
	import HomePage from '#lib/HomePage.svelte';

	let { data } = $props();
</script>

<HomePage docCount={data.docCount} releases={data.releases} />
