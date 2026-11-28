/** Font handling for html2canvas exports: load the brand fonts, then label the cloned DOM. */

const FACES = ['16px "HP Simplified"', '16px "BlackedOut"', '16px "Noto Sans"'];

/** html2canvas snapshots computed styles, so the fonts must be loaded before capture. */
export async function ensureExportFonts(): Promise<void> {
	if (typeof document === 'undefined' || !document.fonts) return;
	try {
		await Promise.all(FACES.map((face) => document.fonts.load(face)));
		await document.fonts.ready;
	} catch {
		// A missing font falls back to the system face; capture still works.
	}
}

/** Apply the same type roles as the site to a cloned export root. */
export function applyExportFonts(root: Element | null): void {
	if (!root) return;
	(root as HTMLElement).style.fontFamily = "'HP Simplified', sans-serif";
	root.querySelectorAll<HTMLElement>('*').forEach((element) => {
		const tag = element.tagName.toLowerCase();
		const isHeading = ['h1', 'h2', 'h3'].includes(tag) || element.classList.contains('brand-name');
		const isSvgText = element.namespaceURI === 'http://www.w3.org/2000/svg' || tag === 'text';
		if (isHeading) element.style.fontFamily = "'BlackedOut', sans-serif";
		else if (isSvgText) element.style.fontFamily = "'Noto Sans', sans-serif";
	});
}
