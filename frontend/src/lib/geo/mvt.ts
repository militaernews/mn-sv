/**
 * Reads the points of a vector tile (Mapbox Vector Tile 2.1). MapLibre only takes tiles in
 * Web Mercator; NASA's heat detections come in degrees, so they are unpacked here.
 */
export type TileValue = string | number | boolean;

export interface TilePoint {
	/** Position in the tile, 0 to 1 from the top left. */
	x: number;
	y: number;
	properties: Record<string, TileValue>;
}

class Reader {
	at = 0;
	private view: DataView;
	constructor(private bytes: Uint8Array) {
		this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
	}
	get done() {
		return this.at >= this.bytes.length;
	}
	varint(): number {
		let value = 0;
		let factor = 1;
		for (;;) {
			const byte = this.bytes[this.at++];
			if (byte === undefined) throw new Error('Tile ends early');
			value += (byte & 127) * factor;
			if (byte < 128) return value;
			factor *= 128;
		}
	}
	private take(): Uint8Array {
		const end = this.varint() + this.at;
		if (end > this.bytes.length) throw new Error('Tile ends early');
		const part = this.bytes.subarray(this.at, end);
		this.at = end;
		return part;
	}
	part = () => new Reader(this.take());
	text = () => new TextDecoder().decode(this.take());
	float() {
		return this.view.getFloat32((this.at += 4) - 4, true);
	}
	double() {
		return this.view.getFloat64((this.at += 8) - 8, true);
	}
	numbers(): number[] {
		const part = this.part();
		const list: number[] = [];
		while (!part.done) list.push(part.varint());
		return list;
	}
	/** Calls back for every field; whatever is not read is skipped. */
	fields(read: (field: number) => boolean | void) {
		while (!this.done) {
			const tag = this.varint();
			const before = this.at;
			read(Math.floor(tag / 8));
			if (this.at !== before) continue;
			const wire = tag % 8;
			if (wire === 0) this.varint();
			else if (wire === 1) this.at += 8;
			else if (wire === 2) this.part();
			else if (wire === 5) this.at += 4;
			else throw new Error('Unknown field');
		}
	}
}

const zigzag = (value: number) => (value % 2 ? -(value + 1) / 2 : value / 2);

function readValue(part: Reader): TileValue {
	let value: TileValue = '';
	part.fields((field) => {
		if (field === 1) value = part.text();
		else if (field === 2) value = part.float();
		else if (field === 3) value = part.double();
		else if (field === 4 || field === 5) value = part.varint();
		else if (field === 6) value = zigzag(part.varint());
		else if (field === 7) value = part.varint() > 0;
	});
	return value;
}

export function readPoints(bytes: Uint8Array): TilePoint[] {
	const points: TilePoint[] = [];
	const tile = new Reader(bytes);
	tile.fields((tag) => {
		if (tag !== 3) return;
		const layer = tile.part();
		const keys: string[] = [];
		const values: TileValue[] = [];
		const features: { tags: number[]; type: number; geometry: number[] }[] = [];
		let extent = 4096;
		layer.fields((field) => {
			if (field === 2) {
				const part = layer.part();
				const feature = { tags: [] as number[], type: 0, geometry: [] as number[] };
				part.fields((inner) => {
					if (inner === 2) feature.tags = part.numbers();
					else if (inner === 3) feature.type = part.varint();
					else if (inner === 4) feature.geometry = part.numbers();
				});
				features.push(feature);
			} else if (field === 3) keys.push(layer.text());
			else if (field === 4) values.push(readValue(layer.part()));
			else if (field === 5) extent = layer.varint();
		});
		for (const { tags, type, geometry } of features) {
			if (type !== 1) continue;
			const properties: Record<string, TileValue> = {};
			for (let i = 0; i + 1 < tags.length; i += 2) properties[keys[tags[i]]] = values[tags[i + 1]];
			// One "move to" with as many steps as the feature has points.
			let [x, y] = [0, 0];
			for (let i = 1; i + 1 < geometry.length; i += 2) {
				x += zigzag(geometry[i]);
				y += zigzag(geometry[i + 1]);
				points.push({ x: x / extent, y: y / extent, properties });
			}
		}
	});
	return points;
}
