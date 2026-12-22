/**
 * One tab stop for a whole toolbar, with the arrow keys between its buttons. Browsers with
 * `focusgroup` do this themselves; this is for the others.
 */
export function roving(vertical = false) {
	return (bar: HTMLElement) => {
		if ('focusGroup' in HTMLElement.prototype) return;
		const items = () =>
			[...bar.querySelectorAll<HTMLElement>('button, a[href]')].filter((item) => item.offsetParent);
		const mark = (active: HTMLElement | undefined) => {
			for (const item of items()) item.tabIndex = item === active ? 0 : -1;
		};
		mark(items()[0]);
		const focus = (event: FocusEvent) => {
			const item = items().find((entry) => entry === event.target);
			if (item) mark(item);
		};
		const press = (event: KeyboardEvent) => {
			const list = items();
			const at = list.indexOf(event.target as HTMLElement);
			if (at < 0) return;
			const next: Record<string, number> = {
				[vertical ? 'ArrowDown' : 'ArrowRight']: at + 1,
				[vertical ? 'ArrowUp' : 'ArrowLeft']: at - 1,
				Home: 0,
				End: list.length - 1
			};
			if (!(event.key in next)) return;
			event.preventDefault();
			list[(next[event.key] + list.length) % list.length].focus();
		};
		bar.addEventListener('focusin', focus);
		bar.addEventListener('keydown', press);
		return () => {
			bar.removeEventListener('focusin', focus);
			bar.removeEventListener('keydown', press);
		};
	};
}
