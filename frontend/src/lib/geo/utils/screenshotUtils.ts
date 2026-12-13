import { applyExportFonts, ensureExportFonts } from '#lib/exportFonts.js';

export async function captureScreenshot2(): Promise<void> {
	try {
		// Get the main container
		const container = document.querySelector('#container') as HTMLElement;

		if (!container) {
			throw new Error('Container not found');
		}

		// Create a temporary style to fix oklch colors for html2canvas

		// Add temp class
		container.classList.add('temp-screenshot');

		await ensureExportFonts();
		const { default: html2canvas } = await import('html2canvas-pro');
		const canvas = await html2canvas(container, {
			useCORS: true,
			allowTaint: true,
			scale: 2,
			logging: true,
			backgroundColor: '#06142a',
			onclone: (doc: Document) => applyExportFonts(doc.querySelector('#container')),
			ignoreElements: (element: Element) => {
				return (
					element.classList.contains('dropdown-content') ||
					element.classList.contains('modal') ||
					element.classList.contains('navbar')
				);
			}
		});

		// Clean up
		container.classList.remove('temp-screenshot');

		// Download the screenshot
		canvas.toBlob((blob: Blob | null) => {
			if (blob) {
				const url = URL.createObjectURL(blob);
				const a = document.createElement('a');
				a.href = url;
				a.download = `map-screenshot-${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.png`;
				document.body.appendChild(a);
				a.click();
				document.body.removeChild(a);
				URL.revokeObjectURL(url);
			}
		}, 'image/png');
	} catch (error) {
		console.error('html2canvas failed:', error);
		alert("Screenshot capture failed. Please try using your browser's built-in screenshot tools.");
		throw error;
	}
}
