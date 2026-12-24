import { hourlyFields } from './ensemble.ts';
import type { WeatherDay, WeatherSlot } from './weather.ts';

export type WeatherLocation = {
	latitude: number;
	longitude: number;
};

export type DailyAstronomy = {
	time: string[];
	sunrise: string[];
	sunset: string[];
	daylight_duration: number[];
};

export type FutureEnsembleModel = 'icon_seamless' | 'ecmwf_ifs025';

const MET_CURRENT_VARIABLES = [
	'temperature_2m',
	'relative_humidity_2m',
	'precipitation',
	'rain',
	'showers',
	'snowfall',
	'weather_code',
	'is_day',
	'wind_speed_10m',
	'wind_gusts_10m',
] as const;

const MET_HOURLY_VARIABLES = [
	'temperature_2m',
	'relative_humidity_2m',
	'precipitation',
	'weather_code',
	'is_day',
	'wind_speed_10m',
	'wind_gusts_10m',
	'shortwave_radiation',
	'vapour_pressure_deficit',
] as const;

const DAILY_ASTRONOMY_VARIABLES = ['sunrise', 'sunset', 'daylight_duration'] as const;
const WIND_SPEED_UNIT = 'ms' as const;

function buildUrl(host: string, location: WeatherLocation, params: Record<string, string>): string {
	return `${host}?${new URLSearchParams({
		latitude: String(location.latitude),
		longitude: String(location.longitude),
		timezone: 'auto',
		...params,
	})}`;
}

export function buildMetNoUrl(location: WeatherLocation): string {
	return buildUrl('https://api.open-meteo.com/v1/metno', location, {
		forecast_days: '1',
		current: MET_CURRENT_VARIABLES.join(','),
		hourly: MET_HOURLY_VARIABLES.join(','),
		wind_speed_unit: WIND_SPEED_UNIT,
	});
}

export function buildForecastDailyUrl(location: WeatherLocation): string {
	return buildUrl('https://api.open-meteo.com/v1/forecast', location, {
		forecast_days: '8',
		daily: DAILY_ASTRONOMY_VARIABLES.join(','),
	});
}

export function buildEnsembleUrl(location: WeatherLocation, model: FutureEnsembleModel): string {
	return buildUrl('https://ensemble-api.open-meteo.com/v1/ensemble', location, {
		forecast_days: '8',
		models: model,
		hourly: Object.keys(hourlyFields).join(','),
		wind_speed_unit: WIND_SPEED_UNIT,
	});
}

export function buildWeatherDays(
	daily: DailyAstronomy,
	metNo: WeatherSlot[],
	ensembles: Record<'icon-ensemble' | 'ecmwf-ensemble', WeatherSlot[]>,
): WeatherDay[] {
	return daily.time.map((dateKey, dayIndex) => {
		const onDay = (slot: WeatherSlot) => slot.time.startsWith(dateKey);
		let source: WeatherDay['source'] = 'metno';
		let slots = dayIndex === 0 ? metNo.filter(onDay) : [];
		if (dayIndex > 0) {
			const order =
				dayIndex <= 4
					? (['icon-ensemble', 'ecmwf-ensemble'] as const)
					: (['ecmwf-ensemble', 'icon-ensemble'] as const);
			for (const model of order) {
				const candidate = ensembles[model].filter(onDay);
				if (
					candidate.length !== 24 ||
					candidate.some((slot, hour) => Number(slot.time.slice(11, 13)) !== hour)
				)
					continue;
				source = model;
				slots = candidate;
				break;
			}
		}
		if (!slots.length) throw new Error(`Missing hourly data for D+${dayIndex}`);
		const temperatures = slots.map((slot) => slot.temperature);
		return {
			dayIndex,
			source,
			dateKey,
			sunrise: daily.sunrise[dayIndex],
			sunset: daily.sunset[dayIndex],
			daylightDuration: daily.daylight_duration[dayIndex],
			temperatureMax: Math.max(...temperatures),
			temperatureMin: Math.min(...temperatures),
			precipitationHours: slots.filter((slot) => slot.precipitation > 0.1).length,
			windSpeedMax: Math.max(...slots.map((slot) => slot.windSpeed)),
			slots,
		};
	});
}
