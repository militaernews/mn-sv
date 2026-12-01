/** Clipboard and share helpers shared by the team tools. */

/** Copy text; falls back to a hidden textarea where the async API is blocked (some webviews). */
export async function copyText(text: string): Promise<boolean> {
	try {
		await navigator.clipboard.writeText(text);
		return true;
	} catch {
		try {
			const area = document.createElement('textarea');
			area.value = text;
			area.setAttribute('readonly', '');
			area.style.position = 'fixed';
			area.style.opacity = '0';
			document.body.append(area);
			area.select();
			const ok = document.execCommand('copy');
			area.remove();
			return ok;
		} catch {
			return false;
		}
	}
}

export const canShare = () => typeof navigator !== 'undefined' && 'share' in navigator;

/** Open the system share sheet. Resolves false when sharing is unavailable or cancelled. */
export async function shareLink(url: string, title?: string): Promise<boolean> {
	if (!canShare()) return false;
	try {
		await navigator.share({ url, title });
		return true;
	} catch {
		return false;
	}
}
