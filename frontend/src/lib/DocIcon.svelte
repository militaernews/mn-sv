<script lang="ts">
	import type { Component } from 'svelte';
	import IconCompass from '~icons/lucide/compass';
	import IconUser from '~icons/lucide/user-round';
	import IconGem from '~icons/lucide/gem';
	import IconNewspaper from '~icons/lucide/newspaper';
	import IconScanEye from '~icons/lucide/scan-eye';
	import IconMap from '~icons/lucide/map';
	import IconChart from '~icons/lucide/chart-column';
	import IconSearch from '~icons/lucide/search';
	import IconLink from '~icons/lucide/link';
	import IconSend from '~icons/lucide/send';
	import IconSparkles from '~icons/lucide/sparkles';
	import IconUsers from '~icons/lucide/users-round';
	import IconBot from '~icons/lucide/bot';
	import IconPlug from '~icons/lucide/plug';
	import IconHelp from '~icons/lucide/circle-help';
	import type { DocIconName } from './docsMeta.js';

	let { name, class: className = 'size-5' }: { name: DocIconName; class?: string } = $props();

	const ICONS: Record<DocIconName, Component> = {
		compass: IconCompass,
		user: IconUser,
		gem: IconGem,
		newspaper: IconNewspaper,
		'scan-eye': IconScanEye,
		map: IconMap,
		chart: IconChart,
		search: IconSearch,
		link: IconLink,
		send: IconSend,
		sparkles: IconSparkles,
		users: IconUsers,
		bot: IconBot,
		plug: IconPlug,
		help: IconHelp
	};
	const Icon = $derived(ICONS[name] ?? IconCompass);
</script>

<Icon class={className} aria-hidden="true" />
