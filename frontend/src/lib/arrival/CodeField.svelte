<script lang="ts">
	/** Takes the link or the code from it once more, for whoever arrived with a broken one. */
	import { PRIMARY } from '#lib/profile/buttons.js';

	interface Props {
		label: string;
		/** What stands in the field at first. */
		start?: string;
		action: string;
		/** Finds the code in what was typed. */
		read: (text: string) => string | null;
		/** Said when there is none. */
		unreadable: string;
		onfound: (code: string) => void;
	}
	let { label, start = '', action, read, unreadable, onfound }: Props = $props();

	const id = $props.id();
	let field: HTMLInputElement;
	// svelte-ignore state_referenced_locally
	let typed = $state(start);
	let wrong = $state(false);

	function submit(event: SubmitEvent) {
		event.preventDefault();
		const code = read(typed);
		wrong = !code;
		if (code) onfound(code);
		else field.focus();
	}
</script>

<form onsubmit={submit}>
	<label for={id}>{label}</label>
	<div class="row">
		<input
			{id}
			bind:this={field}
			bind:value={typed}
			oninput={() => (wrong = false)}
			autocomplete="off"
			autocorrect="off"
			autocapitalize="none"
			spellcheck="false"
			enterkeyhint="go"
			aria-invalid={wrong ? 'true' : undefined}
			aria-describedby="{id}-said"
		/>
		<button type="submit" class={PRIMARY}>{action}</button>
	</div>
	<p
		id="{id}-said"
		class="said"
		role={wrong ? 'alert' : 'status'}
		aria-live={wrong ? 'assertive' : 'polite'}
	>
		{wrong ? unreadable : ''}
	</p>
</form>

<style>
	label {
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--strong);
	}
	.row {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin-top: 0.4rem;
	}
	input {
		flex: 1 1 11rem;
		min-width: 0;
		min-height: 2.75rem;
		border: 1px solid var(--line);
		border-radius: 0.8rem;
		background: var(--bg-2);
		padding-inline: 0.85rem;
		font-size: 1rem;
		color: var(--ink);
	}
	input:focus-visible {
		border-color: var(--accent);
		outline: 2px solid var(--ring);
	}
	.said {
		font-size: 0.875rem;
		line-height: 1.5;
		color: light-dark(
			color-mix(in oklab, var(--color-error) 82%, black),
			color-mix(in oklab, var(--color-error) 60%, white)
		);
	}
	.said:not(:empty) {
		margin-top: 0.5rem;
	}
</style>
