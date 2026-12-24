import { z } from 'zod';
import { cachedJson } from '#lib/server/weather-cache.ts';
import { ensembleSchema, hourlyFields, normalizeEnsembleSlots } from '#lib/utils/ensemble.ts';
import type { CurrentWeather, WeatherSlot } from '#lib/utils/weather.ts';
import {
	buildEnsembleUrl,
	buildForecastDailyUrl,
	buildMetNoUrl,
	buildWeatherDays,
} from '#lib/utils/weather-api.ts';
import { APIARY_LAT, APIARY_LON } from '$app/env/private';
import type { LayoutServerLoad } from './$types';

const localTime = z.iso.datetime({ local: true });
const series = z.array(z.number().nullable());

const currentSchema = z.object({
	time: localTime,
	interval: z.number().positive(),
	temperature_2m: z.number(),
	relative_humidity_2m: z.number(),
	precipitation: z.number().nullable(),
	rain: z.number().nullable(),
	showers: z.number().nullable(),
	snowfall: z.number().nullable(),
	weather_code: z.number(),
	is_day: z.number(),
	wind_speed_10m: z.number(),
	wind_gusts_10m: z.number(),
});

const hourlySchema = z.object({
	...hourlyFields,
	time: z.array(localTime).nonempty(),
	relative_humidity_2m: series,
	shortwave_radiation: series,
	vapour_pressure_deficit: series,
});

const metNoSchema = z.object({
	timezone: z.string().min(1),
	utc_offset_seconds: z.number(),
	current: currentSchema,
	hourly: hourlySchema,
});
const astronomySchema = z.object({
	daily: z.object({
		time: z.array(z.iso.date()).length(8),
		sunrise: z.array(localTime).length(8),
		sunset: z.array(localTime).length(8),
		daylight_duration: z.array(z.number()).length(8),
	}),
});

function normalizeCurrent(current: z.infer<typeof currentSchema>): CurrentWeather {
	return {
		time: current.time,
		interval: current.interval,
		temperature: current.temperature_2m,
		windSpeed: current.wind_speed_10m,
		windGusts: current.wind_gusts_10m,
		precipitation: current.precipitation ?? 0,
		rain: current.rain ?? 0,
		showers: current.showers ?? 0,
		snowfall: current.snowfall ?? 0,
		humidity: current.relative_humidity_2m,
		weatherCode: current.weather_code,
		isDay: current.is_day === 1,
	};
}

function normalizeMetNoSlots(hourly: z.infer<typeof hourlySchema>): WeatherSlot[] {
	const slots: WeatherSlot[] = [];

	for (let index = 0; index < hourly.time.length; index++) {
		const temperature = hourly.temperature_2m[index];
		const windSpeed = hourly.wind_speed_10m[index];
		const windGusts = hourly.wind_gusts_10m[index];
		const precipitation = hourly.precipitation[index];
		const humidity = hourly.relative_humidity_2m[index];
		const vapourPressureDeficit = hourly.vapour_pressure_deficit[index];
		const shortwaveRadiation = hourly.shortwave_radiation[index];
		const weatherCode = hourly.weather_code[index];
		const isDay = hourly.is_day[index];

		if (
			temperature == null ||
			windSpeed == null ||
			windGusts == null ||
			precipitation == null ||
			humidity == null ||
			vapourPressureDeficit == null ||
			shortwaveRadiation == null ||
			weatherCode == null ||
			isDay == null
		) {
			continue;
		}

		slots.push({
			time: hourly.time[index],
			temperature,
			windSpeed,
			windGusts,
			precipitation,
			precipitationProbability: null,
			humidity,
			vapourPressureDeficit,
			shortwaveRadiation,
			weatherCode,
			isDay: isDay === 1,
		});
	}

	return slots;
}

const minute = 60_000;
const getMetNo = cachedJson(5 * minute, (raw) => {
	const data = metNoSchema.parse(raw);
	return {
		timezone: data.timezone,
		utcOffsetSeconds: data.utc_offset_seconds,
		current: normalizeCurrent(data.current),
		slots: normalizeMetNoSlots(data.hourly),
	};
});
const getAstronomy = cachedJson(360 * minute, (raw) => astronomySchema.parse(raw).daily);
const getEnsemble = cachedJson(180 * minute, (raw) =>
	normalizeEnsembleSlots(ensembleSchema.parse(raw).hourly),
);

export const load: LayoutServerLoad = async ({ depends, fetch }) => {
	depends('data:weather');
	if (APIARY_LAT == null || APIARY_LON == null) throw new Error('Weather API failed');
	try {
		const apiary = { latitude: APIARY_LAT, longitude: APIARY_LON };
		const [{ slots, ...weather }, daily, icon, ecmwf] = await Promise.all([
			getMetNo(fetch, buildMetNoUrl(apiary)),
			getAstronomy(fetch, buildForecastDailyUrl(apiary)),
			getEnsemble(fetch, buildEnsembleUrl(apiary, 'icon_seamless')),
			getEnsemble(fetch, buildEnsembleUrl(apiary, 'ecmwf_ifs025')),
		]);
		const days = buildWeatherDays(daily, slots, { 'icon-ensemble': icon, 'ecmwf-ensemble': ecmwf });
		return { weather: { ...weather, days } };
	} catch {
		throw new Error('Weather API failed');
	}
};
