<script lang="ts">
	import DocArticle from '#lib/DocArticle.svelte';

	let { data } = $props();
</script>

<DocArticle docs={data.docs} nav={data.nav} />
