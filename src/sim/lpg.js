// LPG fuel system: cylinders, the truck's cylinder bracket, the cage they live
// in, and the cylinder-change procedure with every step a real operator does.
//
// A cylinder is a thing in the world. It sits in the cage, rides on a truck, or
// is carried by the operator. The truck runs only when a mounted cylinder has
// propane, its service valve is open and the quick coupler is connected.

import { LPG_CYLINDER } from './specs.js';

export class LpgSystem {
	constructor(sim) {
		this.sim = sim;
		this.cylinders = new Map();
		this.mounts = new Map(); // truckId -> { cylinderId, strap, coupler, pinAligned, leakChecked }
		this.cage = { full: [], empty: [] }; // slot arrays of cylinder ids (null = empty slot)
		const L = sim.layout.propaneCage;
		this.cage.full = Array.from({ length: L.fullSlots }, () => null);
		this.cage.empty = Array.from({ length: L.emptySlots }, () => null);
		this.procedure = []; // ordered log of steps, for coaching and scoring
	}

	newCylinder(id, fraction) {
		const c = { id, propaneKg: LPG_CYLINDER.propaneCapacityKg * fraction, valveOpen: false, where: 'none' };
		this.cylinders.set(id, c);
		return c;
	}

	mountInitial(truck, fraction) {
		const c = this.newCylinder(`LPG-${this.cylinders.size + 1}`, fraction);
		c.valveOpen = true;
		c.where = `truck:${truck.id}`;
		this.mounts.set(truck.id, { cylinderId: c.id, strap: true, coupler: true, pinAligned: true, leakChecked: true });
	}

	stockCage(fullCount, emptyCount) {
		for (let i = 0; i < fullCount && i < this.cage.full.length; i++) {
			const c = this.newCylinder(`LPG-${this.cylinders.size + 1}`, 1);
			c.where = `cage:full:${i}`;
			this.cage.full[i] = c.id;
		}
		for (let i = 0; i < emptyCount && i < this.cage.empty.length; i++) {
			const c = this.newCylinder(`LPG-${this.cylinders.size + 1}`, 0.02);
			c.where = `cage:empty:${i}`;
			this.cage.empty[i] = c.id;
		}
	}

	mountOf(truck) {
		return this.mounts.get(truck.id) || null;
	}

	cylinderOn(truck) {
		const m = this.mountOf(truck);
		return m && m.cylinderId ? this.cylinders.get(m.cylinderId) : null;
	}

	supplyFor(truck) {
		if (truck.spec.fuel !== 'lpg') return { ok: true, pinAligned: true };
		const m = this.mountOf(truck);
		const c = this.cylinderOn(truck);
		const ok = !!(m && c && m.coupler && c.valveOpen && c.propaneKg > 0.01);
		return { ok, pinAligned: !m || m.pinAligned };
	}

	burn(truck, kg) {
		const c = this.cylinderOn(truck);
		if (!c || truck.spec.fuel !== 'lpg') return;
		c.propaneKg = Math.max(0, c.propaneKg - kg * (this.sim.settings.fuelBurnScale ?? 1));
	}

	fuelFraction(truck) {
		if (truck.spec.fuel !== 'lpg') return 1;
		const c = this.cylinderOn(truck);
		return c ? c.propaneKg / LPG_CYLINDER.propaneCapacityKg : 0;
	}

	log(step, ok = true, note = '') {
		this.procedure.push({ t: this.sim.time, step, ok, note });
		this.sim.emit('lpg-step', { step, ok, note });
	}

	// ---- operator actions. Each returns { ok, message }. ---------------------

	_needsHands() {
		const op = this.sim.operator;
		if (op.carrying) return { ok: false, message: 'Your hands are full.' };
		return null;
	}

	closeValve(truck) {
		const c = this.cylinderOn(truck);
		if (!c) return { ok: false, message: 'No cylinder on the truck.' };
		if (!c.valveOpen) return { ok: false, message: 'The cylinder valve is already closed.' };
		c.valveOpen = false;
		this.log('close-valve');
		this.sim.emit('valve', { open: false });
		const running = truck.engine === 'running';
		return { ok: true, message: running ? 'Valve closed (clockwise). Let the engine run until it stalls to empty the line.' : 'Valve closed (clockwise).' };
	}

	openValve(truck) {
		const m = this.mountOf(truck);
		const c = this.cylinderOn(truck);
		if (!c) return { ok: false, message: 'No cylinder on the truck.' };
		if (c.valveOpen) return { ok: false, message: 'The valve is already open.' };
		if (!m.coupler) this.sim.safety.flag('LPG_VALVE_OPEN_DISCONNECTED');
		c.valveOpen = true;
		this.log('open-valve', m.coupler);
		this.sim.emit('valve', { open: true });
		return { ok: true, message: 'Valve opened slowly (counter-clockwise). Listen and smell for leaks.' };
	}

	disconnectCoupler(truck) {
		const m = this.mountOf(truck);
		const c = this.cylinderOn(truck);
		if (!m || !c) return { ok: false, message: 'No cylinder on the truck.' };
		if (!m.coupler) return { ok: false, message: 'The hose is already disconnected.' };
		const op = this.sim.operator;
		if (!op.ppe.gloves) this.sim.safety.flag('PPE_GLOVES');
		if (c.valveOpen) {
			this.sim.safety.flag('LPG_DISCONNECT_UNDER_PRESSURE');
			this.sim.emit('lpg-spray', {});
		}
		if (truck.engine === 'running') this.sim.safety.flag('LPG_ENGINE_RUNNING');
		m.coupler = false;
		m.leakChecked = false;
		this.log('disconnect-coupler', !c.valveOpen);
		return { ok: true, message: 'Quick coupler unscrewed by hand. Keep the fitting out of the dirt.' };
	}

	connectCoupler(truck) {
		const m = this.mountOf(truck);
		if (!m || !m.cylinderId) return { ok: false, message: 'Mount a cylinder first.' };
		if (m.coupler) return { ok: false, message: 'The hose is already connected.' };
		m.coupler = true;
		this.log('connect-coupler');
		return { ok: true, message: 'Coupler threaded on hand-tight. Never use a wrench.' };
	}

	unlatchStrap(truck) {
		const m = this.mountOf(truck);
		if (!m || !m.cylinderId) return { ok: false, message: 'No cylinder on the bracket.' };
		if (!m.strap) return { ok: false, message: 'The strap is already open.' };
		m.strap = false;
		this.log('unlatch-strap');
		return { ok: true, message: 'Bracket strap released.' };
	}

	latchStrap(truck) {
		const m = this.mountOf(truck);
		if (!m || !m.cylinderId) return { ok: false, message: 'No cylinder on the bracket.' };
		if (m.strap) return { ok: false, message: 'The strap is already latched.' };
		m.strap = true;
		this.log('latch-strap');
		return { ok: true, message: 'Strap latched over the cylinder.' };
	}

	liftOff(truck) {
		const busy = this._needsHands();
		if (busy) return busy;
		const m = this.mountOf(truck);
		const c = this.cylinderOn(truck);
		if (!c) return { ok: false, message: 'No cylinder on the truck.' };
		if (m.coupler) return { ok: false, message: 'Disconnect the fuel hose first.' };
		if (m.strap) return { ok: false, message: 'Release the bracket strap first.' };
		const op = this.sim.operator;
		if (!op.ppe.gloves) this.sim.safety.flag('PPE_GLOVES');
		if (!op.ppe.glasses) this.sim.safety.flag('PPE_EYES');
		if (c.valveOpen) this.sim.safety.flag('LPG_MOVED_VALVE_OPEN');
		m.cylinderId = null;
		m.pinAligned = false;
		c.where = 'carried';
		op.carrying = { kind: 'cylinder', id: c.id };
		this.log('lift-off');
		return { ok: true, message: 'Cylinder lifted off. Bend your knees: a full one weighs about 70 lb.' };
	}

	mount(truck) {
		const op = this.sim.operator;
		const m = this.mountOf(truck);
		if (!op.carrying || op.carrying.kind !== 'cylinder') return { ok: false, message: 'Carry a cylinder to the bracket.' };
		if (m && m.cylinderId) return { ok: false, message: 'There is already a cylinder on the bracket.' };
		const c = this.cylinders.get(op.carrying.id);
		this.mounts.set(truck.id, { cylinderId: c.id, strap: false, coupler: false, pinAligned: false, leakChecked: false });
		c.where = `truck:${truck.id}`;
		op.carrying = null;
		this.log('mount');
		return { ok: true, message: 'Cylinder on the bracket. Rotate it until the locating pin drops into the hole.' };
	}

	alignPin(truck) {
		const m = this.mountOf(truck);
		if (!m || !m.cylinderId) return { ok: false, message: 'No cylinder on the bracket.' };
		if (m.pinAligned) return { ok: false, message: 'The pin is already seated.' };
		m.pinAligned = true;
		this.log('align-pin');
		return { ok: true, message: 'Locating pin seated: relief valve at 12 o’clock, liquid pickup at the bottom.' };
	}

	leakCheck(truck) {
		const m = this.mountOf(truck);
		const c = this.cylinderOn(truck);
		if (!m || !c) return { ok: false, message: 'No cylinder on the truck.' };
		if (!m.coupler || !c.valveOpen) return { ok: false, message: 'Connect the hose and open the valve before checking for leaks.' };
		m.leakChecked = true;
		this.log('leak-check');
		return { ok: true, message: 'No hiss, no frost, no smell. Connection is tight.' };
	}

	takeFromCage(rack, slot) {
		const busy = this._needsHands();
		if (busy) return busy;
		const arr = this.cage[rack];
		const id = arr && arr[slot];
		if (!id) return { ok: false, message: 'That slot is empty.' };
		const op = this.sim.operator;
		if (!op.ppe.gloves) this.sim.safety.flag('PPE_GLOVES');
		arr[slot] = null;
		const c = this.cylinders.get(id);
		c.where = 'carried';
		c.valveOpen = false;
		op.carrying = { kind: 'cylinder', id };
		this.log(`take-${rack}`);
		const pct = Math.round((c.propaneKg / LPG_CYLINDER.propaneCapacityKg) * 100);
		return { ok: true, message: `Took cylinder ${id} (${pct}% full).` };
	}

	putInCage(rack, slot) {
		const op = this.sim.operator;
		if (!op.carrying || op.carrying.kind !== 'cylinder') return { ok: false, message: 'You are not carrying a cylinder.' };
		const arr = this.cage[rack];
		if (!arr || arr[slot]) return { ok: false, message: 'That slot is taken.' };
		const c = this.cylinders.get(op.carrying.id);
		if (c.valveOpen) this.sim.safety.flag('LPG_STORED_VALVE_OPEN');
		const frac = c.propaneKg / LPG_CYLINDER.propaneCapacityKg;
		if (rack === 'full' && frac < 0.9) this.sim.safety.flag('LPG_PARTIAL_IN_FULL');
		arr[slot] = c.id;
		c.where = `cage:${rack}:${slot}`;
		op.carrying = null;
		this.log(`store-${rack}`);
		return { ok: true, message: `Cylinder stored in the ${rack.toUpperCase()} rack, relief valve up.` };
	}

	snapshot() {
		return {
			cylinders: [...this.cylinders.values()].map((c) => ({
				id: c.id,
				fraction: Math.round((c.propaneKg / LPG_CYLINDER.propaneCapacityKg) * 1000) / 1000,
				valveOpen: c.valveOpen,
				where: c.where,
			})),
			mounts: Object.fromEntries(this.mounts),
			cage: { full: [...this.cage.full], empty: [...this.cage.empty] },
		};
	}
}
