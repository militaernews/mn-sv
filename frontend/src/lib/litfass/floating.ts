/**
 * For the button of a popover: what older browsers need to open it and to put it beside the
 * button. Everywhere else `commandfor` and the anchor rules of `.lf-float` do both.
 */
export function floating() {
	return (button: HTMLButtonElement) => {
		const box = document.getElementById(button.getAttribute('commandfor') ?? '');
		if (!box) return;
		if (!('commandForElement' in button)) (button as HTMLButtonElement).popoverTargetElement = box;
		if (CSS.supports('position-area', 'block-end')) return;
		const place = () => {
			const at = button.getBoundingClientRect();
			const [width, height] = [box.offsetWidth, box.offsetHeight];
			const below = at.bottom + height + 8 <= innerHeight;
			box.style.left = `${Math.max(8, Math.min(at.right, innerWidth - 8) - width)}px`;
			box.style.top = `${Math.max(8, below ? at.bottom : at.top - height)}px`;
		};
		box.addEventListener('toggle', place);
		return () => box.removeEventListener('toggle', place);
	};
}
