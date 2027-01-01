/** Turn off browser page zoom from a pinch anywhere except inside elements marked
 *  `data-pinch-zoom` (maps and the citation graph handle that gesture themselves). */
const PINCH_ZOOM_ALLOWED = '[data-pinch-zoom]';

function allowed(target: EventTarget | null): boolean {
	return target instanceof Element && Boolean(target.closest(PINCH_ZOOM_ALLOWED));
}

export function lockPinchZoom(): () => void {
	const gesture = (event: Event) => {
		if (!allowed(event.target)) event.preventDefault();
	};
	const touchmove = (event: Event) => {
		const touch = event as TouchEvent;
		if (touch.touches.length > 1 && !allowed(event.target)) event.preventDefault();
	};
	const wheel = (event: Event) => {
		const scroll = event as WheelEvent;
		if (scroll.ctrlKey && !allowed(event.target)) event.preventDefault();
	};
	const active: AddEventListenerOptions = { passive: false };
	document.addEventListener('gesturestart', gesture, active);
	document.addEventListener('gesturechange', gesture, active);
	document.addEventListener('gestureend', gesture, active);
	document.addEventListener('touchmove', touchmove, active);
	document.addEventListener('wheel', wheel, active);
	return () => {
		document.removeEventListener('gesturestart', gesture);
		document.removeEventListener('gesturechange', gesture);
		document.removeEventListener('gestureend', gesture);
		document.removeEventListener('touchmove', touchmove);
		document.removeEventListener('wheel', wheel);
	};
}
