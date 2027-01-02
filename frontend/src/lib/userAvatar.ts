/** One or two letters for a person without a profile picture. */
export function initials(name: string): string {
	const words = name
		.trim()
		.split(/[^\p{L}\p{N}]+/u)
		.filter(Boolean);
	if (!words.length) return '?';
	const letters = Array.from(words[0]);
	if (words.length === 1) return letters.slice(0, 2).join('').toUpperCase();
	return `${letters[0]}${Array.from(words[1])[0]}`.toUpperCase();
}
