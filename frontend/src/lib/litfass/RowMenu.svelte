<script lang="ts" module>
	import type { NavIcon } from '#lib/sitePages.js';

	export interface MenuItem {
		icon: NavIcon;
		label: string;
		/** What it means or costs, below the label. */
		hint?: string;
		/** Where it leads; without it `run` is called. */
		href?: string;
		run?: () => void;
		/** Something is lost by it. */
		bad?: boolean;
	}
</script>

<script lang="ts">
	/** The further actions of one entry, behind a button with three dots. */
	import IconMore from '~icons/lucide/ellipsis';
	import { roving } from '#lib/roving.js';
	import { floating } from './floating.js';

	let { label, items }: { label: string; items: readonly MenuItem[] } = $props();

	const id = $props.id();
	let trigger = $state<HTMLButtonElement>();
	let menu = $state<HTMLElement>();
	let open = $state(false);
	/** Only the keyboard moves the focus into the menu; a pointer leaves it on the button. */
	let enter = false;

	const first = () => menu?.querySelector<HTMLElement>('button, a')?.focus();

	function press(event: KeyboardEvent) {
		if (event.key !== 'ArrowDown') return;
		event.preventDefault();
		if (open) return first();
		enter = true;
		trigger?.click();
	}

	function toggled(event: ToggleEvent) {
		open = event.newState === 'open';
		if (open && enter) first();
		enter = false;
	}
</script>

<button
	bind:this={trigger}
	id="{id}-button"
	type="button"
	class="more grid size-11 flex-none place-items-center rounded-full text-muted transition-[background-color] duration-150 ease-[ease] hover:bg-page-2 hover:text-strong aria-expanded:bg-page-2 aria-expanded:text-strong"
	aria-label={label}
	title={label}
	aria-haspopup="menu"
	aria-expanded={open}
	commandfor="{id}-menu"
	command="toggle-popover"
	onclick={(event) => (enter ||= event.detail === 0)}
	onkeydown={press}
	{@attach floating()}
>
	<IconMore class="size-5" aria-hidden="true" />
</button>
<div
	bind:this={menu}
	id="{id}-menu"
	popover="auto"
	class="fixed inset-auto my-[0.3rem] max-w-[calc(100%_-_1.5rem)] border border-line bg-card text-ink [box-shadow:0_18px_44px_-16px_rgb(2_12_30_/_0.6)] min-w-56 rounded-2xl p-[0.35rem] [position-area:block-end_span-inline-start] [position-try-fallbacks:flip-block,flip-inline,flip-block_flip-inline] motion-safe:[&:popover-open]:animate-[lf-float_120ms_ease-out]"
	ontoggle={toggled}
>
	<!-- svelte-ignore a11y_interactive_supports_focus: the focus moves between its items -->
	<div
		role="menu"
		aria-labelledby="{id}-button"
		{...{ focusgroup: 'menu nomemory' }}
		{@attach roving(true)}
		onkeydown={(event) => event.key === 'Tab' && menu?.hidePopover()}
	>
		{#each items as { icon: Icon, label: name, hint, href, run, bad } (name)}
			<svelte:element
				this={href ? 'a' : 'button'}
				role="menuitem"
				{href}
				type={href ? undefined : 'button'}
				target={href?.startsWith('http') ? '_blank' : undefined}
				rel={href?.startsWith('http') ? 'noreferrer' : undefined}
				class={[
					'item flex w-full min-h-11 items-center gap-[0.7rem] rounded-[0.7rem] px-3 py-[0.35rem] text-start text-[0.9rem] font-semibold outline-none focus:bg-accent-soft focus-visible:[box-shadow:inset_0_0_0_2px_var(--accent)]',
					bad ? 'is-bad [color:var(--bad)]' : 'text-strong'
				]}
				onclick={() => {
					menu?.hidePopover();
					run?.();
				}}
				onpointermove={(event: PointerEvent & { currentTarget: HTMLElement }) =>
					event.currentTarget.focus({ preventScroll: true })}
			>
				<Icon class="size-4.5 shrink-0" aria-hidden="true" />
				<span>
					{name}
					{#if hint}<small class="block text-[0.775rem] font-medium text-muted">{hint}</small>{/if}
				</span>
			</svelte:element>
		{/each}
	</div>
</div>
