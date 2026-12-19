import { existsSync, readFileSync } from 'node:fs';

export interface ImageSize {
	width: number;
	height: number;
}

/** Reads the intrinsic size from the header of a PNG, JPEG, GIF or WebP. */
function sizeOf(bytes: Buffer): ImageSize | null {
	// PNG: 8-byte signature, then the IHDR chunk with big-endian width/height.
	if (bytes.length >= 24 && bytes.toString('latin1', 1, 4) === 'PNG')
		return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
	// GIF: logical screen descriptor, little-endian.
	if (bytes.length >= 10 && bytes.toString('latin1', 0, 3) === 'GIF')
		return { width: bytes.readUInt16LE(6), height: bytes.readUInt16LE(8) };
	// JPEG: walk the marker segments until a start-of-frame carries the size.
	if (bytes.length > 4 && bytes[0] === 0xff && bytes[1] === 0xd8) {
		let i = 2;
		while (i + 9 < bytes.length) {
			if (bytes[i] !== 0xff) {
				i++;
				continue;
			}
			const marker = bytes[i + 1];
			if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
				i += 2;
				continue;
			}
			const length = bytes.readUInt16BE(i + 2);
			const isFrame =
				marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
			if (isFrame) return { width: bytes.readUInt16BE(i + 7), height: bytes.readUInt16BE(i + 5) };
			i += 2 + length;
		}
		return null;
	}
	// WebP: RIFF container; VP8X stores 24-bit minus-one sizes, VP8 has them in the frame header.
	if (bytes.length >= 30 && bytes.toString('latin1', 0, 4) === 'RIFF') {
		const kind = bytes.toString('latin1', 12, 16);
		if (kind === 'VP8X')
			return {
				width: bytes.readUIntLE(24, 3) + 1,
				height: bytes.readUIntLE(27, 3) + 1
			};
		if (kind === 'VP8 ')
			return {
				width: bytes.readUInt16LE(26) & 0x3fff,
				height: bytes.readUInt16LE(28) & 0x3fff
			};
		if (kind === 'VP8L') {
			const bits = bytes.readUInt32LE(21);
			return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
		}
	}
	return null;
}

/**
 * Intrinsic size of a local asset referenced by a docs page, so its <img> can
 * carry width/height and the page does not jump while it loads. Remote images
 * and files that are missing or unreadable return null (no attributes).
 */
export function imageSize(href: string): ImageSize | null {
	if (!href.startsWith('/') || href.startsWith('//')) return null;
	const path = href.split(/[?#]/)[0];
	try {
		// Vite runs from the repo root, so assets live under frontend/static;
		// the bare static/ path covers a run from inside frontend/.
		const file = [`frontend/static${path}`, `static${path}`].find((candidate) =>
			existsSync(candidate)
		);
		if (!file) return null;
		return sizeOf(readFileSync(file));
	} catch {
		return null;
	}
}
