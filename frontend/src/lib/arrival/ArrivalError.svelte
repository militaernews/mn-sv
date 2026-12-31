<script lang="ts">
	/** A refusal a page knows how to explain, and beside the general error page for everything else. */
	import type { Snippet } from 'svelte';
	import { localeState } from '#lib/locale.svelte.js';
	import Emblem from '#lib/login/Emblem.svelte';
	import type { NavIcon } from '#lib/sitePages.js';
	import ErrorPage from '../../routes/+error.svelte';
	import Arrival from './Arrival.svelte';

	interface Props {
		/** Whether this is the route's own refusal rather than a general failure. */
		active: boolean;
		/** Read when rendered, so a language change picks the new words. */
		title: () => string;
		lead: () => string;
		icon: NavIcon;
		children: Snippet;
	}
	let { active, title, lead: leadText, icon, children }: Props = $props();
</script>

<svelte:head>
	{#if active}
		{#key localeState.value}<title>{title()} · MilitärNews</title>{/key}
	{/if}
</svelte:head>

{#if active}
	{#key localeState.value}
		<Arrival title={title()}>
			{#snippet picture()}<Emblem mode="still" target={{ icon }} />{/snippet}
			{#snippet lead()}{leadText()}{/snippet}
			{@render children()}
		</Arrival>
	{/key}
{:else}
	<ErrorPage />
{/if}
