<script lang="ts">
	/** A field for an address or an ID that also takes a name: it lists the people who fit, and
	 *  one tap fills in what belongs to them. */
	import { tick } from 'svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { contactOf, readIdentity } from './access.js';
	import Marked from './Marked.svelte';
	import PersonMark from './PersonMark.svelte';
	import { matches, personName, type Person } from './people.js';
	import { roleLabel, roleTone } from './roles.js';

	let {
		people,
		value = $bindable(''),
		name,
		label,
		hint,
		telegram = false,
		onpick
	}: {
		/** Everybody who can be found by name. */
		people: readonly Person[];
		value: string;
		/** Name of the form field. */
		name: string;
		label: string;
		hint?: string;
		/** Only accounts of Telegram fit. */
		telegram?: boolean;
		onpick?: (person: Person) => void;
	} = $props();

	const own = $props.id();
	let field = $state<HTMLInputElement>();
	let list = $state<HTMLElement>();
	/** Told off only after somebody has finished typing. */
	let left = $state(false);

	const identity = $derived.by(() => {
		const read = readIdentity(value);
		return telegram && read?.provider !== 'telegram' ? null : read;
	});
	const known = $derived(
		identity ? people.find(({ subject }) => subject === identity.subject) : undefined
	);
	const usable = (person: Person) =>
		telegram ? person.telegramId !== null : Boolean(person.email || person.telegramId);
	const found = $derived(
		value.trim() && !known
			? people.filter((person) => usable(person) && matches(person, value.replace(/^@/, '')))
			: []
	);
	const SHOWN = 4;
	const problem = $derived(
		!value.trim() || identity
			? ''
			: telegram
				? m.adminAccessUnreadTelegram()
				: m.adminAccessUnread()
	);
	const help = $derived(
		found.length > SHOWN
			? m.toolsCount({ count: SHOWN, total: found.length })
			: (!found.length && problem) || hint
	);
	/** The browser says it when the form is sent with a name or half an address. */
	const check = (node: HTMLInputElement) => node.setCustomValidity(problem);

	async function pick(person: Person) {
		value = (telegram ? null : person.email) ?? String(person.telegramId);
		left = false;
		onpick?.(person);
		await tick();
		field?.focus();
	}
	function step(event: KeyboardEvent, by: number) {
		const buttons = [...(list?.querySelectorAll('button') ?? [])];
		if (!buttons.length) return;
		event.preventDefault();
		const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
		(at + by < 0 ? field : buttons[Math.min(at + by, buttons.length - 1)])?.focus();
	}
	function onkeydown(event: KeyboardEvent) {
		if (event.key === 'ArrowDown') step(event, 1);
		else if (event.key === 'ArrowUp' && document.activeElement !== field) step(event, -1);
		else if (event.key === 'Escape' && document.activeElement !== field) field?.focus();
		else if (event.key === 'Enter' && event.target === field && !identity && found.length === 1) {
			// The name was clear enough. A second Enter sends the form.
			event.preventDefault();
			void pick(found[0]);
		}
	}
</script>

<!-- svelte-ignore a11y_no_static_element_interactions (the arrow keys move between field and list) -->
<div class="picker" {onkeydown}>
	<label class="admin-field">
		<span>{label}</span>
		<input
			bind:this={field}
			bind:value
			{name}
			class="admin-input"
			type="text"
			inputmode={telegram ? undefined : 'email'}
			autocomplete="off"
			autocapitalize="none"
			spellcheck="false"
			maxlength="254"
			required
			aria-describedby="{own}-hint"
			aria-invalid={left && problem && !found.length ? true : undefined}
			onblur={() => (left = true)}
			oninput={() => (left = false)}
			{@attach check}
		/>
	</label>

	{#if found.length}
		<div class="found" bind:this={list} role="group" aria-label={m.adminAccessKnown()}>
			{#each found.slice(0, SHOWN) as person (person.uid)}
				<button type="button" onclick={() => pick(person)}>
					<PersonMark name={personName(person)} role={person.role} />
					<span class="min-w-0 flex-1">
						<strong><Marked text={personName(person)} query={value} /></strong>
						<span class="contact"><Marked text={contactOf(person)} query={value} /></span>
					</span>
					<span class="admin-pill" data-tone={roleTone(person.role)}>{roleLabel(person.role)}</span>
				</button>
			{/each}
		</div>
	{/if}
	<p id="{own}-hint" class={['hint', left && problem && !found.length && 'is-problem']}>{help}</p>
	<span class="sr-only" role="status">
		{found.length ? `${m.adminAccessKnown()}: ${found.length}` : ''}
	</span>
</div>

<style>
	.found {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.25rem;
		margin-top: 0.375rem;
		border: 1px solid var(--line);
		border-radius: 0.875rem;
		background: var(--card);
		padding: 0.25rem;
	}
	.found button {
		display: flex;
		min-height: 3rem;
		align-items: center;
		gap: 0.625rem;
		border-radius: 0.65rem;
		padding: 0.35rem 0.5rem;
		text-align: left;
		transition: background-color 150ms ease;
	}
	.found button:hover,
	.found button:focus-visible {
		background: var(--accent-soft);
	}
	.found button:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: -2px;
	}
	.found strong,
	.contact {
		display: block;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.found strong {
		font-size: 0.875rem;
		color: var(--strong);
	}
	.contact {
		font-size: 0.75rem;
		color: var(--muted);
	}
	.hint:empty {
		display: none;
	}
	.hint {
		margin-top: 0.375rem;
		font-size: 0.8125rem;
		color: var(--muted);
	}
	.is-problem {
		color: color-mix(in oklab, var(--color-error) 70%, var(--strong));
	}
</style>
