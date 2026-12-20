import { describe, expect, test } from 'bun:test';
import { sparkline } from '#lib/intel/spark.js';

describe('activity sparkline', () => {
	test('empty series has no path', () => {
		const spark = sparkline([]);
		expect(spark.line).toBe('');
		expect(spark.area).toBe('');
		expect(spark.peak).toBe(0);
	});

	test('one value is a single point at the left edge', () => {
		const spark = sparkline([5]);
		expect(spark.line.startsWith('M2 ')).toBe(true);
		expect(spark.last.x).toBe(2);
		expect(spark.last.y).toBe(2);
	});

	test('the peak touches the top and zero the baseline', () => {
		const spark = sparkline([0, 10, 5], 120, 32, 2);
		expect(spark.peak).toBe(10);
		// Highest value at the top padding, zero on the baseline.
		const points = spark.line
			.split(/[ML]/)
			.filter(Boolean)
			.map((p) => p.trim().split(' '));
		expect(Number(points[0][1])).toBe(30);
		expect(Number(points[1][1])).toBe(2);
		expect(spark.last.x).toBe(118);
	});

	test('negative and broken values count as zero', () => {
		const spark = sparkline([-4, Number.NaN, 0, 8]);
		expect(spark.peak).toBe(8);
		expect(spark.line).not.toContain('NaN');
		expect(spark.line).not.toContain('undefined');
	});

	test('a flat series stays on the baseline', () => {
		const spark = sparkline([0, 0, 0]);
		const ys = spark.line
			.split(/[ML]/)
			.filter(Boolean)
			.map((p) => Number(p.trim().split(' ')[1]));
		expect(new Set(ys)).toEqual(new Set([30]));
	});

	test('the area closes against the baseline', () => {
		const spark = sparkline([1, 2, 3]);
		expect(spark.area.startsWith(spark.line)).toBe(true);
		expect(spark.area.endsWith('Z')).toBe(true);
		expect(spark.area).toContain('L118 30 L2 30 Z');
	});
});
