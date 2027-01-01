<script lang="ts">
	/** The page behind a link somebody was sent: what it is about and the one thing to do next,
	 *  and beside it what that opens. */
	import type { Snippet } from 'svelte';

	interface Props {
		title: string;
		lead?: Snippet;
		picture: Snippet;
		/** The picture is the point of the page and stands above the title. */
		tall?: boolean;
		children: Snippet;
		/** Beside the rest, below it on phones. */
		aside?: Snippet;
	}
	let { title, lead, picture, tall = false, children, aside }: Props = $props();

	let heading: HTMLHeadingElement;
	/** For a page that turns into its result: whoever listens hears the new title. */
	export function announce() {
		heading.focus({ preventScroll: true });
	}
</script>

<main
	class="@container mx-auto w-full max-w-page px-[var(--page-gutter)] pt-[var(--page-top)] pb-[var(--page-bottom)]"
>
	<div
		class={[
			'mx-auto w-[min(100%,34rem)] overflow-hidden rounded-card border border-line bg-card p-0',
			'@max-[21rem]:-mx-[0.375rem] @max-[21rem]:w-[calc(100%_+_0.75rem)]',
			aside &&
				'@min-[44rem]:grid @min-[44rem]:w-full @min-[44rem]:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]'
		]}
	>
		<div
			class="grid min-w-0 content-start gap-[1.375rem] p-5 @max-[21rem]:px-[0.875rem] @max-[21rem]:py-4 @min-[44rem]:p-8"
		>
			<header
				class={[
					'flex items-center gap-4',
					tall
						? 'flex-col gap-3 text-center'
						: '@max-[30rem]:grid @max-[30rem]:grid-cols-[auto_minmax(0,1fr)] @max-[30rem]:gap-y-3'
				]}
			>
				{@render picture()}
				<div class={['min-w-0', !tall && '@max-[30rem]:contents']}>
					<h1
						bind:this={heading}
						tabindex="-1"
						class="font-sans text-[clamp(1.5rem,1.2rem_+_1.6vw,2.1rem)] font-extrabold leading-[1.2] text-strong outline-none [overflow-wrap:anywhere]"
					>
						{title}
					</h1>
					{#if lead}<div
							class={[
								'mt-1 leading-normal text-muted [&_strong]:text-strong',
								!tall && '@max-[30rem]:col-span-full @max-[30rem]:mt-0'
							]}
						>
							{@render lead()}
						</div>{/if}
				</div>
			</header>
			{@render children()}
		</div>
		{#if aside}<div
				class="border-t border-line bg-page-2 p-5 @max-[21rem]:px-[0.875rem] @max-[21rem]:py-4 @min-[44rem]:border-t-0 @min-[44rem]:border-l @min-[44rem]:p-8"
			>
				{@render aside()}
			</div>{/if}
	</div>
</main>
