import type { Map as MapLibre } from 'maplibre-gl';

/** A plane that points north, for the live aircraft; drawn here so that no file is needed. */
export function planeIcon(): ImageData {
	const size = 48;
	const canvas = document.createElement('canvas');
	canvas.width = canvas.height = size;
	const context = canvas.getContext('2d')!;
	context.scale(size / 24, size / 24);
	const shape = new Path2D(
		'M12 1.8c.9 0 1.5 1.3 1.5 3v4.4l8 4.6v2.2l-8-2.5v4.6l2.2 1.7v1.7L12 20.5l-3.7 1v-1.7l2.2-1.7v-4.6l-8 2.5v-2.2l8-4.6V4.8c0-1.7.6-3 1.5-3Z'
	);
	context.lineJoin = 'round';
	context.lineWidth = 1.8;
	context.strokeStyle = '#06142a';
	context.stroke(shape);
	context.fillStyle = '#ffcc00';
	context.fill(shape);
	return context.getImageData(0, 0, size, size);
}

/** Signs a map style asks for: the plane is drawn here, the others its publisher left out. */
export const giveSigns = (map: MapLibre) =>
	map.setMissingStyleImageResolver((id) => {
		if (id === 'mn-plane') map.addImage(id, planeIcon(), { pixelRatio: 2 });
		else map.addImage(id, { width: 1, height: 1, data: new Uint8Array(4) });
	});
