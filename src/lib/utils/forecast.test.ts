import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { day, slot } from './fixtures.ts';
import {
	buildDaySummaries,
	buildForecast,
	forecastLabel,
	forecastWindowSummary,
} from './forecast.ts';

describe('weather view models', () => {
	const now = new Date('2026-04-15T10:15:00Z');
	const days = [
		day('2026-04-15', [
			slot('2026-04-15T09:00', { temperature: 10 }),
			slot('2026-04-15T10:00', { temperature: 13 }),
			slot('2026-04-15T11:00'),
			slot('2026-04-15T12:00', { temperature: 13, precipitationProbability: 52 }),
			slot('2026-04-15T13:00', { temperature: 10 }),
		]),
		day('2026-04-16', [slot('2026-04-16T12:00', { temperature: 10, windSpeed: 21 })], 1),
	];

	test('builds day summaries and a viable forecast window', () => {
		const summaries = buildDaySummaries(days, 'UTC', now);
		const forecast = buildForecast(days, 0, 'UTC', now);

		assert.equal(summaries[0].label, 'Today');
		assert.equal(summaries[0].date, '15/4');
		assert.equal(summaries[0].dateKey, '2026-04-15');
		assert.equal(summaries[0].status, 'green');
		assert.equal(summaries[0].metricLabel, '52%');
		assert.equal(summaries[1].dateKey, '2026-04-16');
		assert.equal(summaries[1].status, 'red');
		assert.equal(summaries[1].metricLabel, 'WND 21');
		assert.equal(forecastLabel(summaries, 1), `${summaries[1].label} 16/4`);
		assert.deepEqual(
			forecast.map((item) => [item.time, item.suitability, item.isWindow]),
			[
				['10:00', 'yellow', false],
				['11:00', 'green', true],
				['12:00', 'yellow', true],
				['13:00', 'red', false],
			],
		);
		assert.equal(forecast.find((item) => item.isWindowStart)?.time, '11:00');
		assert.equal(forecast.find((item) => item.time === '12:00')?.riskLabel, '52%');
		assert.equal(forecastWindowSummary(forecast), 'Open 11:00-12:00');
	});
});
