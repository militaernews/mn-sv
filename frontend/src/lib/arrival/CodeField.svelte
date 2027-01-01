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
	<label for={id} class="text-sm font-bold text-strong">{label}</label>
	<div class="mt-[0.4rem] flex flex-wrap gap-2">
		<input
			{id}
			class="input h-auto min-h-11 min-w-0 flex-[1_1_11rem] rounded-[0.8rem] border-line bg-page-2 px-[0.85rem] text-base text-ink focus-visible:border-accent focus-visible:outline-2 focus-visible:outline-[var(--ring)]"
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
		class="mt-2 text-sm leading-normal text-[color:light-dark(color-mix(in_oklab,var(--color-error)_82%,black),color-mix(in_oklab,var(--color-error)_60%,white))] empty:mt-0"
		role={wrong ? 'alert' : 'status'}
		aria-live={wrong ? 'assertive' : 'polite'}
	>
		{wrong ? unreadable : ''}
	</p>
</form>
