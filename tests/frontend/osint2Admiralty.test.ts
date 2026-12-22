import { describe, expect, test } from 'bun:test';
import {
	ADMIRALTY_CREDIBILITY,
	ADMIRALTY_SOURCES,
	admiraltyCode,
	admiraltyColor,
	admiraltyLevel,
	admiraltyWeight,
	atLeastAsStrong,
	readAdmiralty,
	weakestGrade
} from '#lib/osint2/admiralty.js';

describe('admiralty grades', () => {
	test('reads only complete, valid grades', () => {
		expect(readAdmiralty({ source: 'b', credibility: 2 })).toEqual({ source: 'B', credibility: 2 });
		expect(readAdmiralty({ source: 'A', credibility: '3' })).toEqual({
			source: 'A',
			credibility: 3
		});
		expect(readAdmiralty(null)).toBeNull();
		expect(readAdmiralty({ source: 'G', credibility: 1 })).toBeNull();
		expect(readAdmiralty({ source: 'A', credibility: 7 })).toBeNull();
		expect(readAdmiralty({ source: 'A' })).toBeNull();
		expect(readAdmiralty('A1')).toBeNull();
	});

	test('the code joins both axes', () => {
		expect(admiraltyCode({ source: 'B', credibility: 2 })).toBe('B2');
		expect(admiraltyCode({ source: 'F', credibility: 6 })).toBe('F6');
	});

	test('weight runs from A1 (1) down to F6 (0)', () => {
		expect(admiraltyWeight({ source: 'A', credibility: 1 })).toBe(1);
		expect(admiraltyWeight({ source: 'F', credibility: 6 })).toBe(0);
		expect(admiraltyWeight({ source: 'A', credibility: 6 })).toBeLessThan(
			admiraltyWeight({ source: 'A', credibility: 1 })
		);
		expect(admiraltyWeight({ source: 'F', credibility: 1 })).toBe(
			admiraltyWeight({ source: 'A', credibility: 6 })
		);
	});

	test('level and colour follow the weight', () => {
		expect(admiraltyLevel({ source: 'A', credibility: 1 })).toBe('good');
		expect(admiraltyLevel({ source: 'C', credibility: 3 })).toBe('fair');
		expect(admiraltyLevel({ source: 'F', credibility: 6 })).toBe('poor');
		expect(admiraltyColor({ source: 'A', credibility: 1 })).toBe('#22c55e');
		expect(admiraltyColor({ source: 'F', credibility: 6 })).toBe('#ef4444');
	});

	test('the weakest grade of a chain is the lowest one', () => {
		expect(
			weakestGrade([
				{ source: 'A', credibility: 1 },
				null,
				{ source: 'D', credibility: 3 },
				{ source: 'B', credibility: 5 }
			])
		).toEqual({ source: 'D', credibility: 3 });
		expect(weakestGrade([null, undefined])).toBeNull();
		expect(weakestGrade([])).toBeNull();
	});

	test('strength compares both axes', () => {
		expect(atLeastAsStrong({ source: 'A', credibility: 2 }, { source: 'B', credibility: 2 })).toBe(
			true
		);
		expect(atLeastAsStrong({ source: 'B', credibility: 2 }, { source: 'A', credibility: 2 })).toBe(
			false
		);
		expect(atLeastAsStrong({ source: 'B', credibility: 3 }, { source: 'B', credibility: 2 })).toBe(
			false
		);
	});

	test('both scales are complete', () => {
		expect(ADMIRALTY_SOURCES).toEqual(['A', 'B', 'C', 'D', 'E', 'F']);
		expect(ADMIRALTY_CREDIBILITY).toEqual([1, 2, 3, 4, 5, 6]);
	});
});
