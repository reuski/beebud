import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ensembleSchema, normalizeEnsembleSlots } from './ensemble.ts';
import { slot } from './fixtures.ts';
import {
	buildEnsembleUrl,
	buildForecastDailyUrl,
	buildMetNoUrl,
	buildWeatherDays,
} from './weather-api.ts';

const dates = Array.from({ length: 6 }, (_, index) => `2026-04-${15 + index}`);
const daily = {
	time: dates,
	sunrise: dates.map((date) => `${date}T06:00`),
	sunset: dates.map((date) => `${date}T20:00`),
	daylight_duration: dates.map(() => 50400),
};

test('requests local forecasts in m/s and the site metrics needed by nectar gates', () => {
	const location = { latitude: 0, longitude: 0 };
	const met = new URL(buildMetNoUrl(location)).searchParams;
	const ensemble = new URL(buildEnsembleUrl(location, 'icon_seamless')).searchParams;
	assert.ok(met.get('hourly')?.includes('vapour_pressure_deficit'));
	assert.equal(met.get('wind_speed_unit'), 'ms');
	assert.equal(ensemble.get('wind_speed_unit'), 'ms');
	assert.equal(ensemble.get('models'), 'icon_seamless');
	assert.equal(ensemble.get('timezone'), 'auto');
	assert.equal(new URL(buildForecastDailyUrl(location)).searchParams.get('forecast_days'), '8');
});

test('prefers ICON through D+4 and ECMWF thereafter, never mixing incomplete days', () => {
	const future = dates
		.slice(1)
		.flatMap((date) =>
			Array.from({ length: 24 }, (_, hour) => slot(`${date}T${String(hour).padStart(2, '0')}:00`)),
		);
	const models = { 'icon-ensemble': [...future], 'ecmwf-ensemble': [...future] };
	const days = () => buildWeatherDays(daily, [slot(`${dates[0]}T12:00`)], models);
	assert.deepEqual(
		days().map((day) => day.source),
		['metno', 'icon-ensemble', 'icon-ensemble', 'icon-ensemble', 'icon-ensemble', 'ecmwf-ensemble'],
	);
	models['icon-ensemble'].splice(5, 1);
	assert.equal(days()[1].source, 'ecmwf-ensemble');
	models['ecmwf-ensemble'].splice(8, 1);
	assert.throws(days, /Missing hourly data for D\+1/);
});

test('pairs rain and wet codes by member, uses medians and rejects incomplete base hours', () => {
	const { hourly } = ensembleSchema.parse({
		hourly: {
			time: ['2026-04-16T12:00', '2026-04-16T13:00'],
			temperature_2m: [12, 12],
			temperature_2m_member01: [15, 15],
			temperature_2m_member02: [19, 19],
			precipitation: [0, 0],
			precipitation_member01: [1, 0],
			precipitation_member02: [0, 0],
			weather_code: [1, 1],
			weather_code_member02: [1, 1],
			weather_code_member03: [61, 1],
			wind_speed_10m: [2, 2],
			wind_gusts_10m: [4, null],
			is_day: [1, 1],
		},
	});
	const slots = normalizeEnsembleSlots(hourly);
	assert.equal(slots.length, 1);
	assert.equal(slots[0].temperature, 17);
	assert.equal(slots[0].precipitationProbability, 67);
	assert.equal(slots[0].weatherCode, 61);
});
