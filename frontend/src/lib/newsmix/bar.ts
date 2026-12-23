/** For a bar that sticks to the bottom of the window: tells the page how much room it takes in
 *  `--nm-bar`, so that the site's button back to the top can stay above it. Used as an attachment. */
export function reserveBar(bar: HTMLElement): () => void {
	const root = document.documentElement;
	const observer = new ResizeObserver(() =>
		root.style.setProperty('--nm-bar', `${bar.offsetHeight + 8}px`)
	);
	observer.observe(bar);
	return () => {
		observer.disconnect();
		root.style.removeProperty('--nm-bar');
	};
}
