<!-- Page component (src/routes/auth/login/+page.svelte) -->
<script lang="ts">
	// @ts-nocheck - migrated from the standalone Newsmix app.
	import { page } from '$app/state';

	import FluentEmojiFlatBentoBox from '~icons/fluent-emoji-flat/bento-box';
	import LogosGoogleIcon from '~icons/logos/google-icon';

	let { data }: { data: { mock?: boolean } } = $props();
</script>

<svelte:head>
	<title>Login - NewsMix Sources</title>
	<meta name="description" content="Login to access NewsMix Sources features" />
</svelte:head>

<!-- Header -->
<header class="mb-6 text-center">
	<div class="mb-3 flex justify-center">
		<FluentEmojiFlatBentoBox class="size-12" />
	</div>
	<h1 class="text-2xl font-bold text-white">NewsMix Sources</h1>
	<p class="mt-2 text-base text-white/70">Sign in to continue</p>
</header>

<!-- Login Card -->
<div class="card border border-white/30 bg-white/10 backdrop-blur-md">
	<div class="card-body gap-4 p-6">
		<a
			class="btn border-[#e5e5e5] bg-white text-black"
			href={`/newsmix/auth/login/google?next=${encodeURIComponent(page.url.searchParams.get('next') || '/')}`}
		>
			<LogosGoogleIcon class="size-5" />
			Continue with Google
		</a>

		{#if data.mock}
			<div
				class="rounded-lg border border-yellow-400/40 bg-yellow-400/10 p-3 text-sm text-yellow-200"
			>
				Mock mode · throwaway PGlite database
				<div class="mt-2 flex flex-wrap gap-2">
					<a
						class="btn btn-primary btn-sm"
						href={`/newsmix/auth/mock?user=admin&next=${encodeURIComponent(page.url.searchParams.get('next') || '/')}`}
						>Continue as admin</a
					>
					<a
						class="btn btn-sm"
						href={`/newsmix/auth/mock?user=user&next=${encodeURIComponent(page.url.searchParams.get('next') || '/')}`}
						>Continue as user</a
					>
				</div>
			</div>
		{/if}

		<div class="flex justify-center">
			<script
				async
				src="https://telegram.org/js/telegram-widget.js?23"
				data-telegram-login="nyx_news_bot"
				data-size="large"
				data-auth-url="/auth/callback/telegram"
				data-request-access="write"
			></script>
		</div>

		<div class="text-center text-xs text-white/60">
			By signing in, you agree to our
			<a class="link link-primary" href="/newsmix/terms-of-service">Terms of Service</a>
			and
			<a class="link link-primary" href="/newsmix/privacy-policy">Privacy Policy</a>.
		</div>
	</div>
</div>
