import type { WeatherDay, WeatherSlot } from './weather.ts';

export function slot(time: string, values: Partial<WeatherSlot> = {}): WeatherSlot {
	return {
		time,
		temperature: 18,
		windSpeed: 2,
		windGusts: 4,
		precipitation: 0,
		precipitationProbability: null,
		weatherCode: 1,
		isDay: true,
		...values,
	};
}

export function day(dateKey: string, slots: WeatherSlot[], dayIndex = 0): WeatherDay {
	return {
		dayIndex,
		source: 'metno',
		dateKey,
		sunrise: `${dateKey}T06:00`,
		sunset: `${dateKey}T20:00`,
		daylightDuration: 50_400,
		temperatureMax: Math.max(...slots.map((item) => item.temperature)),
		temperatureMin: Math.min(...slots.map((item) => item.temperature)),
		precipitationHours: slots.filter((item) => item.precipitation > 0.1).length,
		windSpeedMax: Math.max(...slots.map((item) => item.windSpeed)),
		slots,
	};
}
