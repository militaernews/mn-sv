import { describe, expect, test } from 'bun:test';
import { applyExportFonts } from '../../frontend/src/lib/apps/exportFonts.js';

function element(tag: string, className = '', namespaceURI = 'http://www.w3.org/1999/xhtml') {
	return {
		tagName: tag.toUpperCase(),
		namespaceURI,
		classList: { contains: (name: string) => className.split(' ').includes(name) },
		style: { fontFamily: '' }
	};
}

describe('export fonts', () => {
	test('uses the site fonts for headings, body and SVG labels', () => {
		const heading = element('h3');
		const brand = element('span', 'brand-name');
		const label = element('text', '', 'http://www.w3.org/2000/svg');
		const paragraph = element('p');
		const root = {
			...element('div'),
			style: { fontFamily: '' },
			querySelectorAll: () => [heading, brand, label, paragraph]
		};

		applyExportFonts(root as never);

		expect(root.style.fontFamily).toContain('HP Simplified');
		expect(heading.style.fontFamily).toContain('BlackedOut');
		expect(brand.style.fontFamily).toContain('BlackedOut');
		expect(label.style.fontFamily).toContain('Noto Sans');
		expect(paragraph.style.fontFamily).toBe('');
	});
});
