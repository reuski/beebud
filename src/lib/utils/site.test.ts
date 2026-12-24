import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { day, slot } from './fixtures.ts';
import { buildSiteModel } from './site.ts';

describe('Finnish site gates', () => {
	test('rates active spring nectar flow and locks the dormant season', () => {
		const metrics = {
			temperature: 15,
			humidity: 75,
			vapourPressureDeficit: 0.45,
			shortwaveRadiation: 220,
		};
		const spring = buildSiteModel(
			day('2026-04-15', [slot('2026-04-15T10:00', metrics)]),
			undefined,
			'UTC',
			new Date('2026-04-15T09:00:00Z'),
		);
		const winter = buildSiteModel(
			day('2026-01-15', [slot('2026-01-15T12:00', metrics)]),
			undefined,
			'UTC',
			new Date('2026-01-15T09:00:00Z'),
		);

		assert.equal(spring.nectarFlow.rating, 'high');
		assert.equal(spring.nectarFlow.driver, 'Thermal, VPD, and solar in band');
		assert.equal(winter.nectarFlow.rating, 'none');
		assert.equal(winter.nectarFlow.driver, 'Dormant season');
		assert.deepEqual(winter.nectarFlow.factors, []);
	});
});
