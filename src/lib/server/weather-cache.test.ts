import assert from 'node:assert/strict';
import { test } from 'node:test';
import { z } from 'zod';
import { cachedJson } from './weather-cache.ts';

test('shares concurrent fetches, retries rejected payloads and caches only validated data', async () => {
	let calls = 0;
	const get = cachedJson(60_000, z.number().parse);
	const load = () => get(async () => Response.json(++calls === 1 ? 'invalid' : 42), 'weather');
	await assert.rejects(load());
	assert.deepEqual(await Promise.all([load(), load()]), [42, 42]);
	assert.equal(await load(), 42);
	assert.equal(calls, 2);
});

test('backs off after a cold rate limit without leaking the request URL', async () => {
	let calls = 0;
	const get = cachedJson(60_000, z.number().parse);
	const load = () =>
		get(async () => {
			calls++;
			return new Response(null, { status: 429 });
		}, 'private');
	await assert.rejects(load(), /Weather API failed/);
	await assert.rejects(load(), /Weather API failed/);
	assert.equal(calls, 1);
});
