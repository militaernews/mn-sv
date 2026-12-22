/** The picture as a standalone SVG file. */
import { PICTURE } from './colour.js';
import { FONTS, pathOf, type Mark, type TextMark } from './marks.js';
import type { Scene } from './scene.js';

const escape = (text: string) => text.replace(/[&<>"]/g, (char) => `&#${char.charCodeAt(0)};`);
const short = (value: number) => String(Math.round(value * 100) / 100);

export const rotation = ({ rotate, x, y }: TextMark) =>
	rotate ? `rotate(${rotate} ${short(x)} ${short(y)})` : undefined;

function draw(mark: Mark): string {
	const opacity = mark.opacity < 1 ? ` opacity="${short(mark.opacity)}"` : '';
	if (mark.kind === 'text') {
		const turn = rotation(mark);
		return `<text x="${short(mark.x)}" y="${short(mark.y)}" font-family="${FONTS[mark.family]}" font-size="${short(mark.size)}" font-weight="${mark.weight}" fill="${mark.fill}" text-anchor="${mark.anchor}"${turn ? ` transform="${turn}"` : ''}${opacity}>${escape(mark.text)}</text>`;
	}
	const path = pathOf(mark);
	if (!path) return '';
	if (mark.kind === 'line')
		return `<path d="${path}" fill="none" stroke="${mark.stroke}" stroke-width="${short(mark.width)}" stroke-linejoin="round" stroke-linecap="round"${opacity}/>`;
	const ring =
		mark.kind === 'dot' && mark.ringWidth
			? ` stroke="${mark.ring}" stroke-width="${short(mark.ringWidth)}"`
			: '';
	return `<path d="${path}" fill="${mark.fill}"${ring}${opacity}/>`;
}

export interface Watermark {
	/** `<img>` source; a data address keeps the file free of links. */
	src: string;
	opacity: number;
}

export function sceneToSvg(scene: Scene, title: string, watermark: Watermark | null): string {
	const { width, height } = scene;
	const images = watermark
		? scene.watermarks.map(
				({ x, y, w, h }) =>
					`<image href="${escape(watermark.src)}" x="${short(x)}" y="${short(y)}" width="${short(w)}" height="${short(h)}" opacity="${watermark.opacity}"/>`
			)
		: [];
	return [
		'<?xml version="1.0" encoding="UTF-8"?>',
		`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img">`,
		title.trim() ? `<title>${escape(title.trim())}</title>` : '',
		`<rect width="${width}" height="${height}" fill="${PICTURE.background}"/>`,
		...scene.marks.map(draw),
		...images,
		'</svg>'
	]
		.filter(Boolean)
		.join('\n');
}
