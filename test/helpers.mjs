import { Sim } from '../src/sim/index.js';

export async function newSim(opts = {}) {
	return Sim.create({ seed: 1, settings: { pedestrians: false, ...(opts.settings || {}) }, ...opts });
}
export function run(sim, seconds, each) {
	for (let i = 0; i < Math.round(seconds * 120); i++) {
		if (each) each();
		sim.step();
	}
}
/** Put the operator at a world point (on foot). */
export function walkTo(sim, x, z) {
	sim.operator.body.setTranslation({ x, y: 1, z }, true);
	run(sim, 0.3);
}
export function seatAndStart(sim) {
	const t = sim.playerTruck;
	const e = t.entryPointWorld();
	walkTo(sim, e.x, e.z);
	const r = sim.command('mount');
	if (!r.ok) throw new Error(r.message);
	run(sim, 2);
	sim.command('seatbelt', { on: true });
	sim.command('key', { position: 'start' });
	run(sim, 1.2);
	sim.command('key', { position: 'on' });
	return t;
}
