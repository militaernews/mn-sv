/** Follows a reader through a long text. */
import type { Attachment } from 'svelte/attachments';

/** Where on the screen the reader is, in pixels from the top. It begins below the site header
 *  and moves down with the text, so that short sections at its end get their turn too. */
export const readingLine = (share: number, header: number, height: number) =>
	header + share * Math.max(0, height - header);

/** The section being read: the last one that begins above the line. */
export const sectionAt = (tops: readonly number[], line: number) =>
	Math.max(
		0,
		tops.findLastIndex((top) => top <= line)
	);

/** Reports the id of the section on screen (every `h2` with an id begins one, or whatever
 *  `begins` picks) and how much of the text has gone by, from 0 to 1. */
export function following(
	seen: (id: string, share: number) => void,
	begins = 'h2[id]'
): Attachment<HTMLElement> {
	return (text) => {
		let frame = 0;
		const look = () => {
			frame = 0;
			const headings = [...text.querySelectorAll<HTMLElement>(begins)];
			if (!headings.length) return;
			const header = (parseFloat(getComputedStyle(headings[0]).scrollMarginTop) || 96) + 24;
			const box = text.getBoundingClientRect();
			const way = box.height + header - window.innerHeight;
			const share = way > 0 ? Math.min(Math.max((header - box.top) / way, 0), 1) : 0;
			const tops = headings.map((heading) => heading.getBoundingClientRect().top);
			const line = readingLine(share, header, window.innerHeight);
			seen(headings[sectionAt(tops, line)].id, share);
		};
		const later = () => {
			frame ||= requestAnimationFrame(look);
		};
		look();
		window.addEventListener('scroll', later, { passive: true });
		window.addEventListener('resize', later);
		return () => {
			window.removeEventListener('scroll', later);
			window.removeEventListener('resize', later);
			cancelAnimationFrame(frame);
		};
	};
}
