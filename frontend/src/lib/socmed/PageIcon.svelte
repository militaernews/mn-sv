<script lang="ts">
	/** Lucide icon for a toolkit page, chosen by page id with a fallback per platform. */
	import IconTwitter from '~icons/lucide/twitter';
	import IconFacebook from '~icons/lucide/facebook';
	import IconInstagram from '~icons/lucide/instagram';
	import IconYoutube from '~icons/lucide/youtube';
	import IconLinkedin from '~icons/lucide/linkedin';
	import IconSearch from '~icons/lucide/search';
	import IconFileSearch from '~icons/lucide/file-search';
	import IconAtSign from '~icons/lucide/at-sign';
	import IconBookmark from '~icons/lucide/bookmark';
	import IconScan from '~icons/lucide/scan-search';
	import IconGlobe from '~icons/lucide/globe';
	import type { ToolkitPage } from './types.js';

	let { page, class: className = 'size-5' }: { page: Pick<ToolkitPage, 'id'>; class?: string } =
		$props();

	const BY_ID = {
		twitter: IconTwitter,
		twittermonitor: IconScan,
		facebook: IconFacebook,
		instagram: IconInstagram,
		googlebing: IconSearch,
		youtube: IconYoutube,
		'g+link': IconLinkedin,
		documentsearch: IconFileSearch,
		emailusername: IconAtSign,
		bookmarks: IconBookmark
	} as Record<string, typeof IconGlobe>;

	const Icon = $derived(BY_ID[page.id.toLowerCase()] ?? IconGlobe);
</script>

<Icon class={className} aria-hidden="true" />
