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
	class="more"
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
<div bind:this={menu} id="{id}-menu" popover="auto" class="lf-float" ontoggle={toggled}>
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
				class={['item', bad && 'is-bad']}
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
					{#if hint}<small>{hint}</small>{/if}
				</span>
			</svelte:element>
		{/each}
	</div>
</div>

<style>
	.more {
		display: grid;
		width: 2.75rem;
		height: 2.75rem;
		flex: none;
		place-items: center;
		border-radius: 999px;
		color: var(--muted);
		transition: background-color 150ms ease;
	}
	.more:hover,
	.more[aria-expanded='true'] {
		background: var(--bg-2);
		color: var(--strong);
	}
	.lf-float {
		min-width: 14rem;
		border-radius: 1rem;
		padding: 0.35rem;
	}
	.item {
		display: flex;
		width: 100%;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.7rem;
		border-radius: 0.7rem;
		padding: 0.35rem 0.75rem;
		font-size: 0.9rem;
		font-weight: 600;
		text-align: start;
		color: var(--strong);
		outline: none;
	}
	.item:focus {
		background: var(--accent-soft);
	}
	.item:focus-visible {
		box-shadow: inset 0 0 0 2px var(--accent);
	}
	small {
		display: block;
		font-size: 0.775rem;
		font-weight: 500;
		color: var(--muted);
	}
	.is-bad {
		color: var(--bad);
	}
</style>
