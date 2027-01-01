<script lang="ts" module>
	export interface Question {
		title: string;
		text?: string;
		/** The answer that changes nothing. It has the focus and is what closing means. */
		stay: string;
		answers: { value: string; label: string; tone?: 'main' | 'bad' }[];
	}
</script>

<script lang="ts">
	/** A question that has to be answered before something is lost or paid for. */
	import { tick } from 'svelte';

	let dialog = $state<HTMLDialogElement>();
	let question = $state.raw<Question>();
	let settle: ((answer: string) => void) | undefined;
	/** Where focus goes back to when the question is answered or dismissed. */
	let opener: HTMLElement | null = null;

	/** Resolves to the value of the chosen answer, or to '' when nothing should change. */
	export async function ask(next: Question): Promise<string> {
		question = next;
		await tick();
		const focused = document.activeElement;
		opener = focused instanceof HTMLElement ? focused : null;
		dialog?.showModal();
		return new Promise((resolve) => (settle = resolve));
	}

	function closed() {
		if (!dialog) return;
		const answer = dialog.returnValue;
		dialog.returnValue = '';
		const target = opener;
		opener = null;
		if (target?.isConnected) target.focus();
		settle?.(answer);
		settle = undefined;
	}
</script>

<dialog
	bind:this={dialog}
	onclose={closed}
	closedby="any"
	aria-labelledby="lf-ask-title"
	class="m-auto max-h-[calc(100dvh_-_2rem)] w-[min(28rem,calc(100vw_-_2rem))] overflow-y-auto overscroll-contain rounded-[1.375rem] border border-line bg-card p-[1.4rem] text-ink [&::backdrop]:overflow-hidden [&::backdrop]:overscroll-contain [&::backdrop]:[background:rgb(2_10_24_/_0.6)] motion-safe:open:animate-[lf-ask-arrive_200ms_ease]"
>
	{#if question}
		<h2
			id="lf-ask-title"
			class="font-sans text-[1.2rem] leading-[1.3] font-extrabold tracking-normal text-strong [overflow-wrap:anywhere]"
		>
			{question.title}
		</h2>
		{#if question.text}<p class="mt-[0.6rem] text-[0.925rem] leading-normal text-muted">
				{question.text}
			</p>{/if}
		<form
			method="dialog"
			class="mt-5 flex flex-wrap justify-end gap-2 max-[26rem]:flex-col-reverse"
		>
			<!-- svelte-ignore a11y_autofocus: the safe answer gets the focus -->
			<button
				value=""
				autofocus
				class="min-h-11 rounded-full border border-line px-[1.1rem] text-[0.9rem] font-bold text-strong transition-[border-color] duration-150 ease-[ease] hover:border-accent motion-reduce:transition-none"
				>{question.stay}</button
			>
			{#each question.answers as { value, label, tone } (value)}
				<button
					{value}
					class={[
						tone && `is-${tone}`,
						'min-h-11 rounded-full border px-[1.1rem] text-[0.9rem] font-bold transition-[border-color] duration-150 ease-[ease] hover:border-accent motion-reduce:transition-none',
						tone === 'main'
							? 'border-transparent bg-accent text-accent-ink'
							: tone === 'bad'
								? 'border-transparent text-white [background:color-mix(in_oklab,var(--color-error)_82%,black)]'
								: 'border-line text-strong'
					]}>{label}</button
				>
			{/each}
		</form>
	{/if}
</dialog>

<style>
	@keyframes -global-lf-ask-arrive {
		from {
			opacity: 0;
			transform: translateY(8px);
		}
	}
</style>
