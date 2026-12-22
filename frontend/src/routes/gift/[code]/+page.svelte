<script lang="ts">
	import OpenGift from '#lib/arrival/OpenGift.svelte';
	import { localeState } from '#lib/locale.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import SeoHead from '#lib/SeoHead.svelte';
	import type { PageProps } from './$types';

	let { data, params }: PageProps = $props();
</script>

{#key localeState.value}
	<SeoHead title={m.giftTitle()} description={m.giftText()} path="/gift/{params.code}" />
{/key}
<!-- Another code is another gift. -->
{#key params.code}
	<OpenGift code={params.code} viewer={data.viewer} />
{/key}
