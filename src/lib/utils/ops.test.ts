import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { day, slot } from './fixtures.ts';
import { buildOpsModel } from './ops.ts';
import type { WeatherDay, WeatherSlot } from './weather.ts';

function slotAt(dateKey: string, hour: number, values: Partial<WeatherSlot> = {}): WeatherSlot {
	return slot(`${dateKey}T${String(hour).padStart(2, '0')}:00`, values);
}

function span(dateKey: string, hours: number[], values: Partial<WeatherSlot> = {}): WeatherSlot[] {
	return hours.map((hour) => slotAt(dateKey, hour, values));
}

const NOW = new Date('2026-04-15T09:15:00Z');
const ops = (days: WeatherDay[], now = NOW) => buildOpsModel(days, 'UTC', now);

describe('ops view model', () => {
	test('treats yellow-only daylight as a limited ops window', () => {
		const model = ops([
			day('2026-04-15', [
				slotAt('2026-04-15', 10, { temperature: 12 }),
				slotAt('2026-04-15', 11, { temperature: 13 }),
				slotAt('2026-04-15', 12, { temperature: 13 }),
				slotAt('2026-04-15', 13, { temperature: 11 }),
			]),
			day('2026-04-16', [slotAt('2026-04-16', 12, { temperature: 10 })], 1),
		]);

		assert.equal(model.bestWindow?.dateKey, '2026-04-15');
		assert.equal(model.bestWindow?.startTime, '10:00');
		assert.equal(model.bestWindow?.endTime, '13:00');
		assert.equal(model.bestWindow?.status, 'yellow');
		const openHive = model.readiness.find((item) => item.type === 'open-hive');
		assert.equal(openHive?.status, 'yellow');
		assert.equal(openHive?.action, 'Limit');
	});

	test('keeps mixed green and limit windows in limit status', () => {
		const model = ops([
			day('2026-04-15', [
				slotAt('2026-04-15', 10),
				slotAt('2026-04-15', 11, { temperature: 13 }),
				slotAt('2026-04-15', 12),
			]),
		]);

		assert.equal(model.bestWindow?.startTime, '10:00');
		assert.equal(model.bestWindow?.endTime, '13:00');
		assert.equal(model.bestWindow?.status, 'yellow');
		const openHive = model.readiness.find((item) => item.type === 'open-hive');
		assert.equal(openHive?.status, 'yellow');
		assert.equal(openHive?.action, 'Limit');
		const framePull = model.readiness.find((item) => item.type === 'frame-pull');
		assert.equal(framePull?.status, 'yellow');
		assert.equal(framePull?.action, 'Limit');
	});

	test('selects the highest-scoring green run across the forecast horizon', () => {
		const blocked = ['2026-04-16', '2026-04-17', '2026-04-18'].map((dateKey, index) =>
			day(dateKey, [slotAt(dateKey, 10, { temperature: 10 })], index + 1),
		);
		const model = ops([
			day('2026-04-15', span('2026-04-15', [10, 11])),
			...blocked,
			day('2026-04-19', span('2026-04-19', [10, 11, 12]), 4),
		]);

		assert.equal(model.bestWindow?.dateKey, '2026-04-19');
		assert.equal(model.bestWindow?.startTime, '10:00');
		assert.equal(model.bestWindow?.endTime, '13:00');
		assert.equal(model.bestWindow?.durationHours, 3);
		assert.equal(model.bestWindow?.status, 'green');
		const framePull = model.readiness.find((item) => item.type === 'frame-pull');
		assert.equal(framePull?.status, 'green');
		assert.equal(framePull?.action, 'Go');
		assert.equal(model.rangeLabel, '5-day range');
	});

	test('builds readiness from viable windows and sustained rain alerts', () => {
		const model = ops([
			day('2026-04-15', [
				...span('2026-04-15', [10, 11]),
				...span('2026-04-15', [12, 13, 14, 15, 16, 17, 18, 19], {
					precipitationProbability: 80,
				}),
			]),
		]);

		assert.equal(model.alerts[0]?.type, 'extended-rain');
		assert.equal(model.alerts[0]?.label, 'Precip Risk');
		const openHive = model.readiness.find((item) => item.type === 'open-hive');
		assert.equal(openHive?.status, 'green');
		assert.equal(openHive?.action, 'Go');
		assert.equal(openHive?.timing, 'Today 10:00\u201312:00');
		const feedCheck = model.readiness.find((item) => item.type === 'feed-check');
		assert.equal(feedCheck?.status, 'yellow');
		assert.equal(feedCheck?.action, 'Check');
		const secureGear = model.readiness.find((item) => item.type === 'secure-gear');
		assert.equal(secureGear?.status, 'green');
		assert.equal(secureGear?.action, 'Clear');
	});

	test('uses the seasonal precipitation limit for sustained alerts', () => {
		const dateKey = '2026-06-15';
		const now = new Date('2026-06-15T08:15:00Z');
		const alertAt = (precipitationProbability: number) =>
			ops(
				[
					day(
						dateKey,
						span(dateKey, [9, 10, 11, 12, 13, 14, 15, 16], { precipitationProbability }),
					),
				],
				now,
			).alerts.some((alert) => alert.type === 'extended-rain');

		assert.equal(alertAt(44), false);
		assert.equal(alertAt(45), true);
	});
});
