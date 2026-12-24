import { defineEnvVars } from '@sveltejs/kit/env';
import { z } from 'zod';

function coordinate(limit: number) {
	const schema = z.string().trim().min(1).pipe(z.coerce.number<string>().min(-limit).max(limit));
	return (value: string | undefined) => schema.safeParse(value).data;
}

export const variables = defineEnvVars({
	APIARY_LAT: { schema: coordinate(90) },
	APIARY_LON: { schema: coordinate(180) },
});
