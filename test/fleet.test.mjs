import test from 'node:test';
import assert from 'node:assert/strict';
import { newSim, run } from './helpers.mjs';
import { Fleet } from '../src/sim/fleet.js';

test('planner finds a route through the aisles and avoids racking', async () => {
	const sim = await newSim();
	const fleet = new Fleet(sim, { count: 1, demo: false });
	const path = fleet.plan([0, 21], [-30, -15], 'AGV-1');
	assert.ok(path && path.length > 3);
	const occ = fleet.blocked;
	for (const [x, z] of path.slice(1, -1)) {
		const [i, j] = fleet.cellOf(x, z);
		assert.equal(occ[j * fleet.nx + i], 0, `waypoint ${x},${z} inside an obstacle`);
	}
});

test('an autonomous truck completes a real pick-carry-place job with physics', { timeout: 400000 }, async () => {
	const sim = await newSim();
	const fleet = new Fleet(sim, { count: 1 });
	let done = null;
	for (let s = 0; s < 120 * 320 && !done; s++) {
		sim.step();
		done = fleet.jobs.find((j) => j.state === 'done');
	}
	assert.ok(done, `no job finished: ${JSON.stringify(fleet.snapshot().jobs)}`);
	const pal = sim.pallets.get(done.pallet).body.translation();
	assert.ok(Math.hypot(pal.x - done.drop[0], pal.z - done.drop[1]) < 0.8, 'pallet landed in its slot');
	run(sim, 0.1);
});
