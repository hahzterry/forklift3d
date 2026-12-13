// Stability triangle check (OSHA / ANSI B56.1 model).
//
// A counterbalance truck stands on three effective points: the two front tyre
// patches and the rear steer-axle pivot pin. It is stable while the line of
// action of effective gravity (g minus the CG's acceleration) through the
// combined truck + load CG meets the floor inside that triangle.
import { invRotate } from './math.js';

export function stability(truck) {
	const s = truck.spec;
	const sim = truck.sim;
	const q = truck.body.rotation();
	const origin = truck.body.translation();
	let m = truck.body.mass();
	const com = truck.body.worldCom();
	let cx = com.x * m;
	let cy = com.y * m;
	let cz = com.z * m;
	for (const id of truck.carried) {
		const p = sim.pallets.get(id);
		if (!p) continue;
		const pm = p.body.mass();
		const pc = p.body.worldCom();
		cx += pc.x * pm;
		cy += pc.y * pm;
		cz += pc.z * pm;
		m += pm;
	}
	const cgW = { x: cx / m - origin.x, y: cy / m - origin.y, z: cz / m - origin.z };
	const cg = invRotate(q, cgW);
	const a = truck.accel || { x: 0, y: 0, z: 0 };
	const g = invRotate(q, { x: -a.x, y: -9.81 - a.y, z: -a.z });
	const t = g.y < -0.1 ? -cg.y / g.y : 0;
	const px = cg.x + g.x * t;
	const pz = cg.z + g.z * t;
	// Triangle: front patches (0, +-T/2), rear pivot (-L, 0).
	const L = s.wheelbase;
	const h = s.frontTread / 2;
	const forward = -px; // metres behind the front axle line
	// Distance to each lateral edge (front patch -> rear pivot).
	const edge = (side) => {
		const ax = 0;
		const az = side * h;
		const bx = -L;
		const bz = 0;
		const ex = bx - ax;
		const ez = bz - az;
		const len = Math.hypot(ex, ez);
		// signed distance, positive inside the triangle
		return (-side * ((px - ax) * ez - (pz - az) * ex)) / len;
	};
	const lateral = Math.min(edge(1), edge(-1));
	const rear = px + L; // ahead of the rear pivot
	const margin = Math.min(forward, lateral, rear);
	// Normalise against the unloaded static lateral margin (~0.18 m).
	const index = Math.max(-1, Math.min(1, margin / 0.18));
	return {
		cgLocal: [cg.x, cg.y, cg.z],
		projected: [px, pz],
		forwardMargin: forward,
		lateralMargin: lateral,
		index,
		warning: index < 0.25,
	};
}
