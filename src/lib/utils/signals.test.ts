import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { classifyWorkableDay, finnishSeasonFromIso } from './signals.ts';

describe('shared signal gates', () => {
	test('maps Finnish beekeeping seasons from local forecast dates', () => {
		assert.equal(finnishSeasonFromIso('2026-01-15T12:00'), 'dormant');
		assert.equal(finnishSeasonFromIso('2026-04-15T12:00'), 'spring');
		assert.equal(finnishSeasonFromIso('2026-07-15T12:00'), 'summer');
		assert.equal(finnishSeasonFromIso('2026-09-15T12:00'), 'autumn');
	});

	test('keeps day-level green signals tied to at least one open hour', () => {
		assert.equal(classifyWorkableDay(0, 8, 8), 'yellow');
		assert.equal(classifyWorkableDay(1, 5, 8), 'green');
		assert.equal(classifyWorkableDay(0, 1, 8), 'red');
	});
});
