import { z } from 'zod';
import { isWetWeatherCode, type WeatherSlot } from './weather.ts';

const series = z.array(z.number().nullable());
export const hourlyFields = {
	temperature_2m: series,
	precipitation: series,
	weather_code: series,
	is_day: series,
	wind_speed_10m: series,
	wind_gusts_10m: series,
};

export const ensembleSchema = z.object({
	hourly: z
		.object({ time: z.array(z.iso.datetime({ local: true })), ...hourlyFields })
		.catchall(series),
});

type Variable = keyof typeof hourlyFields;
type Hourly = z.infer<typeof ensembleSchema>['hourly'];

function median(values: number[]) {
	values.sort((a, b) => a - b);
	const mid = Math.floor(values.length / 2);
	return values.length % 2 ? values[mid] : (values[mid - 1] + values[mid]) / 2;
}

function dominantCode(codes: number[], risk: number) {
	const wet = risk >= 35 ? codes.filter(isWetWeatherCode) : [];
	const counts = new Map<number, number>();
	for (const value of wet.length ? wet : codes) {
		const code = Math.round(value);
		counts.set(code, (counts.get(code) ?? 0) + 1);
	}
	return [...counts].sort(([a, x], [b, y]) => y - x || a - b)[0][0];
}

export function normalizeEnsembleSlots(hourly: Hourly): WeatherSlot[] {
	const members = new Map<string, Partial<Record<Variable, (number | null)[]>>>();
	for (const key of Object.keys(hourly)) {
		const match = /^(.*)_member(\d+)$/.exec(key);
		if (!match || !Object.hasOwn(hourlyFields, match[1])) continue;
		const member = members.get(match[2]) ?? {};
		member[match[1] as Variable] = hourly[key];
		members.set(match[2], member);
	}
	const variables = Object.keys(hourlyFields) as Variable[];
	const riskMembers = [...members.values()].filter(
		(member) => member.precipitation || member.weather_code,
	);
	const slots: WeatherSlot[] = [];
	for (const [index, time] of hourly.time.entries()) {
		if (variables.some((key) => hourly[key][index] == null)) continue;
		const values = (key: Variable) => {
			const samples: number[] = [];
			for (const member of members.values()) {
				const sample = member[key]?.[index];
				if (sample != null) samples.push(sample);
			}
			return samples.length ? samples : [hourly[key][index] as number];
		};
		let wet = 0;
		let valid = 0;
		for (const member of riskMembers) {
			const amount = member.precipitation?.[index];
			const code = member.weather_code?.[index];
			if (amount == null && code == null) continue;
			valid++;
			if ((amount ?? 0) > 0.1 || isWetWeatherCode(code)) wet++;
		}
		if (riskMembers.length && !valid) continue;
		const risk = valid
			? Math.round((wet / valid) * 100)
			: values('precipitation')[0] > 0.1 || isWetWeatherCode(hourly.weather_code[index])
				? 100
				: 0;
		slots.push({
			time,
			temperature: median(values('temperature_2m')),
			windSpeed: median(values('wind_speed_10m')),
			windGusts: median(values('wind_gusts_10m')),
			precipitation: median(values('precipitation')),
			precipitationProbability: risk,
			weatherCode: dominantCode(values('weather_code'), risk),
			isDay: median(values('is_day')) >= 0.5,
		});
	}
	return slots;
}
