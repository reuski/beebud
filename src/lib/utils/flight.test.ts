import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { calculateFlightSuitability, type WeatherData } from './flight.ts';

function weather(values: Partial<WeatherData> = {}): WeatherData {
	return {
		time: '2026-04-15T12:00',
		temperature: 18,
		windSpeed: 2,
		windGusts: 4,
		precipitationProbability: 0,
		isRaining: false,
		isDay: true,
		weatherCode: 1,
		...values,
	};
}

describe('Finnish flight gates', () => {
	test('uses season-specific thermal and precipitation boundaries', () => {
		assert.equal(calculateFlightSuitability(weather({ temperature: 15 })).status, 'yellow');
		assert.equal(calculateFlightSuitability(weather({ temperature: 16 })).status, 'green');
		assert.equal(
			calculateFlightSuitability(weather({ time: '2026-07-15T12:00', temperature: 15 })).status,
			'green',
		);
		assert.equal(
			calculateFlightSuitability(
				weather({ time: '2026-07-15T12:00', precipitationProbability: 70 }),
			).status,
			'yellow',
		);
		assert.equal(
			calculateFlightSuitability(
				weather({ time: '2026-07-15T12:00', precipitationProbability: 75 }),
			).status,
			'red',
		);
	});

	test('locks wind and dormant weather before opening', () => {
		assert.equal(
			calculateFlightSuitability(weather({ windSpeed: 8, windGusts: 12 })).status,
			'red',
		);
		assert.equal(
			calculateFlightSuitability(weather({ time: '2026-01-15T12:00', temperature: 18 })).reason,
			'Dormant limit',
		);
	});
});
