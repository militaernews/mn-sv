/** Puts files into one ZIP. Nothing is compressed: pictures are already, and the rest is small. */

const TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
	for (let bit = 0; bit < 8; bit++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
	return n;
});

function checksum(bytes: Uint8Array): number {
	let crc = 0xffffffff;
	for (const byte of bytes) crc = TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
	return (crc ^ 0xffffffff) >>> 0;
}

export interface ZipFile {
	name: string;
	bytes: Uint8Array;
}

/** Numbers one after the other, each with its size in bytes, lowest byte first. */
function packed(fields: readonly [value: number, size: number][]): Uint8Array {
	const bytes = new Uint8Array(fields.reduce((sum, [, size]) => sum + size, 0));
	let at = 0;
	for (const [value, size] of fields)
		for (let i = 0; i < size; i++) bytes[at++] = Math.floor(value / 256 ** i) & 0xff;
	return bytes;
}

export function zip(files: readonly ZipFile[], date = new Date()): Uint8Array<ArrayBuffer> {
	const time = (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1);
	const day = ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
	const body: Uint8Array[] = [];
	const index: Uint8Array[] = [];
	let offset = 0;
	for (const { name, bytes } of files) {
		const label = new TextEncoder().encode(name);
		const about: [number, number][] = [
			[20, 2],
			// Names are UTF-8.
			[0x0800, 2],
			[0, 2],
			[time, 2],
			[day, 2],
			[checksum(bytes), 4],
			[bytes.length, 4],
			[bytes.length, 4],
			[label.length, 2],
			[0, 2]
		];
		const head = packed([[0x04034b50, 4], ...about]);
		body.push(head, label, bytes);
		index.push(
			packed([[0x02014b50, 4], [20, 2], ...about, [0, 2], [0, 2], [0, 2], [0, 4], [offset, 4]]),
			label
		);
		offset += head.length + label.length + bytes.length;
	}
	const size = index.reduce((sum, part) => sum + part.length, 0);
	const end = packed([
		[0x06054b50, 4],
		[0, 2],
		[0, 2],
		[files.length, 2],
		[files.length, 2],
		[size, 4],
		[offset, 4],
		[0, 2]
	]);
	const result = new Uint8Array(offset + size + end.length);
	let at = 0;
	for (const part of [...body, ...index, end]) {
		result.set(part, at);
		at += part.length;
	}
	return result;
}
