<script lang="ts">
	/** Results to take along: the whole value is always readable, and a tap copies it. */
	import IconCheck from '~icons/lucide/check';
	import IconCopy from '~icons/lucide/copy';
	import { m } from '../paraglide/messages.js';
	import { copyText } from '../toast.svelte.js';

	export interface Row {
		id: string;
		label: string;
		value: string;
		/** What lands in the clipboard when it is not the value itself. */
		copy?: string;
	}
	let { rows }: { rows: Row[] } = $props();

	let copied = $state('');
	let timer: ReturnType<typeof setTimeout>;

	async function copy({ id, value, copy: text = value }: Row) {
		if (!(await copyText(text, m.convCopied(), m.toastCopyFailed()))) return;
		copied = id;
		clearTimeout(timer);
		timer = setTimeout(() => (copied = ''), 1600);
	}
</script>

<ul class="overflow-hidden rounded-2xl border border-line [&>li+li]:border-t [&>li+li]:border-line">
	{#each rows as row (row.id)}
		<li>
			<button
				type="button"
				class="group grid min-h-12 w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 px-[0.9rem] py-[0.55rem] text-left transition-colors duration-150 hover:bg-accent-soft active:bg-[var(--ring)] focus-visible:rounded-[0.95rem] focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-accent motion-reduce:transition-none min-[40rem]:grid-cols-[11rem_minmax(0,1fr)_auto]"
				onclick={() => copy(row)}
			>
				<span class="col-start-1 text-[0.8rem] font-bold text-muted min-[40rem]:col-auto"
					>{row.label}</span
				>
				<span
					class="col-start-1 text-[0.95rem] text-strong [font-family:ui-monospace,monospace] [overflow-wrap:anywhere] min-[40rem]:col-auto"
					>{row.value}</span
				>
				<span
					class={[
						'col-start-2 row-[1/span_2] transition-[color,transform] duration-150 motion-reduce:transition-none min-[40rem]:col-start-3 min-[40rem]:row-[1]',
						copied === row.id
							? 'text-accent motion-safe:animate-[rows-pop_260ms_ease-out]'
							: 'text-muted group-hover:text-accent'
					]}
				>
					{#if copied === row.id}
						<IconCheck class="size-4" aria-hidden="true" />
					{:else}
						<IconCopy class="size-4" aria-hidden="true" />
					{/if}
					<span class="sr-only">{m.convCopy()}</span>
				</span>
			</button>
		</li>
	{/each}
</ul>

<style>
	@keyframes -global-rows-pop {
		40% {
			transform: scale(1.3);
		}
	}
</style>
