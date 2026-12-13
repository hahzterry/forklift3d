import test from 'node:test';
import assert from 'node:assert/strict';
import { newSim, run, seatAndStart, walkTo } from './helpers.mjs';
import { deratedCapacityKg, LPG_PNEUMATIC_25 } from '../src/sim/index.js';

test('truck rests level on its wheels with the CG where the axle loads put it', async () => {
	const sim = await newSim();
	run(sim, 1);
	const t = sim.playerTruck;
	assert.ok(Math.abs(t.body.translation().y) < 0.03);
	assert.ok(t.wheelStates().every((w) => w.contact));
	const com = t.body.localCom().x;
	assert.ok(com < -0.95 && com > -1.1, `CG ${com}`);
});

test('drives forward, reaches about 11 mph and stops on the brake', async () => {
	const sim = await newSim();
	const t = seatAndStart(sim);
	assert.equal(t.engine, 'running');
	sim.command('parking-brake', { on: false });
	sim.command('direction', { direction: 'F' });
	sim.setControls(null, { accelerator: 1 });
	run(sim, 7);
	assert.ok(t.speed > 4.3 && t.speed < 5.2, `speed ${t.speed}`);
	sim.setControls(null, { accelerator: 0, brake: 1 });
	run(sim, 2);
	assert.ok(Math.abs(t.speed) < 0.05);
});

test('neutral start switch: will not crank in gear', async () => {
	const sim = await newSim();
	const t = sim.playerTruck;
	const e = t.entryPointWorld();
	walkTo(sim, e.x, e.z);
	sim.command('mount');
	run(sim, 2);
	sim.command('direction', { direction: 'F' });
	sim.command('key', { position: 'start' });
	run(sim, 2);
	assert.equal(t.engine, 'off');
});

test('picks up a pallet, carries it and reports load and load centre', async () => {
	const sim = await newSim();
	const t = sim.playerTruck;
	t.body.setTranslation({ x: 10, y: 0.02, z: 20 }, true);
	const pal = sim.addPallet({ id: 'TEST', position: [10 - 0.47 - 3.0 - 0.61, 0, 20], yaw: Math.PI, load: { type: 'blocks', massKg: 1300, height: 0.7 } });
	run(sim, 1);
	seatAndStart(sim);
	sim.command('parking-brake', { on: false });
	sim.setControls(null, { lift: 0.3 });
	run(sim, 0.3);
	sim.setControls(null, { lift: 0 });
	sim.command('direction', { direction: 'F' });
	for (let i = 0; i < 120 * 12; i++) {
		sim.step();
		const face = t.toWorld({ x: 0.47, y: 0, z: 0 });
		if (face.x - (pal.body.translation().x + 0.61) < 0.05) break;
	}
	sim.setControls(null, { brake: 1 });
	run(sim, 0.5);
	sim.setControls(null, { brake: 0, lift: 1, accelerator: 0.8, inching: 1 });
	run(sim, 0.8);
	sim.setControls(null, { lift: 0, tilt: 1 });
	run(sim, 1.5);
	sim.setControls(null, { tilt: 0, accelerator: 0, inching: 0 });
	assert.ok(t.carried.has('TEST'));
	assert.ok(Math.abs(t.loadKg - 1322) < 1);
	assert.ok(t.loadCentre > 0.5 && t.loadCentre < 0.75, `LC ${t.loadCentre}`);
	sim.command('direction', { direction: 'R' });
	sim.setControls(null, { accelerator: 0.5 });
	run(sim, 3);
	assert.ok(t.carried.has('TEST'), 'load stays on the forks while reversing');
});

test('data plate derate follows the constant-moment rule', () => {
	const s = LPG_PNEUMATIC_25;
	const IN = 0.0254;
	const lb = (kg) => kg / 0.45359237;
	assert.ok(Math.abs(lb(deratedCapacityKg(s, 1, 24 * IN)) - 5000) < 1);
	assert.ok(Math.abs(lb(deratedCapacityKg(s, 1, 36 * IN)) - 3899) < 3);
	assert.ok(lb(deratedCapacityKg(s, 189 * IN, 24 * IN)) < 4900);
});

test('full LPG cylinder change, in the right order, scores clean', async () => {
	const sim = await newSim();
	const t = sim.playerTruck;
	const op = sim.operator;
	run(sim, 0.5);
	const ppe = sim.layout.ppeStation.position;
	walkTo(sim, ppe[0] - 0.8, ppe[2]);
	assert.ok(sim.command('interact', { id: 'ppe:gloves' }).ok);
	assert.ok(sim.command('interact', { id: 'ppe:glasses' }).ok);
	const m = t.lpgMountWorld();
	walkTo(sim, m.x - 0.9, m.z);
	for (const id of ['lpg:close-valve', 'lpg:disconnect', 'lpg:unlatch', 'lpg:lift-off']) {
		const r = sim.command('interact', { id });
		assert.ok(r.ok, `${id}: ${r.message}`);
	}
	assert.equal(op.carrying.kind, 'cylinder');
	const cage = sim.layout.propaneCage;
	walkTo(sim, cage.x, cage.z - 1.2);
	const store = sim.interactables().find((i) => i.id.startsWith('cage:store-empty'));
	assert.ok(sim.command('interact', { id: store.id }).ok);
	const take = sim.interactables().find((i) => i.id.startsWith('cage:take-full'));
	assert.ok(sim.command('interact', { id: take.id }).ok);
	walkTo(sim, m.x - 0.9, m.z);
	for (const id of ['lpg:mount', 'lpg:align-pin', 'lpg:latch', 'lpg:connect', 'lpg:open-valve', 'lpg:leak-check']) {
		const r = sim.command('interact', { id });
		assert.ok(r.ok, `${id}: ${r.message}`);
	}
	assert.ok(sim.lpg.fuelFraction(t) > 0.95);
	seatAndStart(sim);
	assert.equal(t.engine, 'running');
	const lpgFlags = sim.safety.violations.filter((v) => v.code.startsWith('LPG') || v.code.startsWith('PPE'));
	assert.deepEqual(lpgFlags, []);
});

test('disconnecting under pressure without gloves is flagged', async () => {
	const sim = await newSim();
	const t = sim.playerTruck;
	const m = t.lpgMountWorld();
	walkTo(sim, m.x - 0.9, m.z);
	sim.command('interact', { id: 'lpg:disconnect' });
	const codes = sim.safety.violations.map((v) => v.code);
	assert.ok(codes.includes('LPG_DISCONNECT_UNDER_PRESSURE'));
	assert.ok(codes.includes('PPE_GLOVES'));
});

test('closing the valve with the engine running stalls it after the line drains', async () => {
	const sim = await newSim();
	const t = seatAndStart(sim);
	sim.lpg.closeValve(t);
	run(sim, 5);
	assert.equal(t.engine, 'running');
	run(sim, 6);
	assert.equal(t.engine, 'off');
});

test('dock: restraint, door and leveler; entering an unrestrained trailer is flagged and it creeps', async () => {
	const sim = await newSim();
	const d = sim.docks.get('D3');
	const panel = sim.dockPanelWorld(d);
	walkTo(sim, panel.x, panel.z + 0.8);
	assert.equal(sim.command('interact', { id: 'dock:D3:leveler' }).ok, false, 'leveler needs the door open');
	assert.ok(sim.command('interact', { id: 'dock:D3:door' }).ok);
	run(sim, 5);
	assert.ok(sim.command('interact', { id: 'dock:D3:leveler' }).ok);
	const tr = sim.trailers.get('T-OUT');
	const t = sim.playerTruck;
	t.seated = true;
	sim.operator.state = 'seated';
	sim.operator.truckId = t.id;
	t.body.setTranslation({ x: 5, y: 0.05, z: -25.4 }, true);
	run(sim, 0.2);
	const codes = sim.safety.violations.map((v) => v.code);
	assert.ok(codes.includes('TRAILER_NOT_RESTRAINED'));
	assert.ok(tr.creep > 0);
});

test('same seed, same inputs: identical result (deterministic)', async () => {
	const a = await newSim();
	const b = await newSim();
	for (const s of [a, b]) {
		seatAndStart(s);
		s.command('parking-brake', { on: false });
		s.command('direction', { direction: 'F' });
		s.setControls(null, { accelerator: 0.7, steer: 0.4, steerMode: 'absolute' });
		run(s, 4);
	}
	assert.deepEqual(a.playerTruck.body.translation(), b.playerTruck.body.translation());
});
