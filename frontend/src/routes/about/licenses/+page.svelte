<script lang="ts">
	import SiteFooter from '#lib/SiteFooter.svelte';
	import IconExternal from '~icons/lucide/external-link';
	import IconCheck from '~icons/lucide/check';
	import SeoHead from '#lib/SeoHead.svelte';
	import { reveal } from '#lib/reveal.js';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { ATTRIBUTIONS, ATTRIBUTION_GROUPS } from '#lib/attributions.js';

	const s = (key: string) =>
		(m as unknown as Record<string, (() => string) | undefined>)[key]?.() ?? '';
</script>

{#key localeState.value}
	<SeoHead title={s('aboutLicenses')} description={s('aboutLicensesText')} path="/about/licenses" />

	<main class="mx-auto max-w-3xl px-4 py-12 sm:px-6">
		<div use:reveal={{ y: 18 }}>
			<h1 class="text-3xl font-extrabold tracking-tight text-[var(--strong)] sm:text-4xl">
				{s('aboutLicenses')}
			</h1>
			<p class="mt-3 leading-relaxed text-[var(--muted)]">{s('aboutLicensesText')}</p>
		</div>

		{#each ATTRIBUTION_GROUPS as group}
			{@const items = ATTRIBUTIONS.filter((item) => item.group === group.key)}
			{#if items.length}
				<section class="mt-8" use:reveal={{ y: 16 }}>
					<h2 class="text-lg font-extrabold text-[var(--strong)]">{group.label}</h2>
					<ul class="mt-3 grid gap-3">
						{#each items as item, i}
							<li
								class="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 shadow-sm transition-all duration-200 hover:border-[color-mix(in_srgb,var(--accent)_25%,var(--line))] hover:shadow-md"
								use:reveal={{ y: 12, delay: Math.min(i * 30, 150) }}
							>
								<div class="flex flex-wrap items-center gap-2">
									<a
										href={item.url}
										target="_blank"
										rel="noopener noreferrer"
										class="inline-flex items-center gap-1 font-bold text-[var(--accent)] hover:underline"
									>
										{item.name}
										<IconExternal class="size-4" aria-hidden="true" />
									</a>
									<span
										class="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-xs font-semibold text-[var(--accent)]"
									>
										{#if item.licenseUrl}
											<a
												href={item.licenseUrl}
												target="_blank"
												rel="noopener noreferrer"
												class="hover:underline">{item.license}</a
											>
										{:else}
											{item.license}
										{/if}
									</span>
									{#if item.integrated}
										<span
											class="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)]"
										>
											<IconCheck class="size-3.5" aria-hidden="true" />
											{s('aboutLicensesIntegrated')}
										</span>
									{/if}
								</div>
								<p class="mt-2 text-sm text-[var(--muted)]">{item.note}</p>
							</li>
						{/each}
					</ul>
				</section>
			{/if}
		{/each}

		<SiteFooter />
	</main>
{/key}
