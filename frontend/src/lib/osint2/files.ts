/** Small browser file helpers: save a generated text, read a picked one. */

export function downloadText(filename: string, text: string, type = 'application/json'): void {
	const blob = new Blob([text], { type: `${type};charset=utf-8` });
	const url = URL.createObjectURL(blob);
	const anchor = document.createElement('a');
	anchor.href = url;
	anchor.download = filename;
	anchor.rel = 'noopener';
	document.body.append(anchor);
	anchor.click();
	anchor.remove();
	// Give the browser a moment to start the download before the URL is gone.
	setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function readFileText(file: File): Promise<string> {
	return file.text();
}

/** A file name that survives every platform: no colons, slashes or quotes. */
export function safeFileName(name: string, extension: string): string {
	const base = name
		.trim()
		.replace(/[^\p{L}\p{N}._ -]+/gu, '-')
		.replace(/\s+/g, ' ')
		.slice(0, 80);
	return `${base || 'case'}.${extension}`;
}
