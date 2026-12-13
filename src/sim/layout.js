// The warehouse, described once as data. The physics world (sim/world.js) and
// the renderer (render/warehouse.js) both build from this, so what you see is
// exactly what you collide with.
//
// World frame: +Y up, warehouse floor at y = 0. The truck court outside the
// dock wall sits one dock height (48 in) lower, the way real cross-dock
// buildings are built, so trailer beds line up with the dock floor.

import { PALLET, UNITS } from './specs.js';

const { IN } = UNITS;

export const DOCK_HEIGHT = 48 * IN;
export const RACK = Object.freeze({
	bay: 108 * IN, // beam length: two 40 in pallet faces side by side
	depth: 42 * IN, // upright frame depth
	upright: 3 * IN,
	beamHeight: 4.5 * IN,
	beamDepth: 2 * IN,
	levels: [72 * IN, 144 * IN], // top of beam above floor
	flue: 6 * IN, // back-to-back row spacer
	height: 192 * IN,
});
export const TRAILER = Object.freeze({
	innerLength: 52.5 * 12 * IN,
	innerWidth: 98.5 * IN,
	innerHeight: 108 * IN,
	wall: 0.05,
	floorTop: 0.035, // trailer bed sits ~1.4 in above dock floor
	bumperGap: 0.1,
});

/** Small deterministic PRNG so every run of a seed builds the same warehouse. */
export function mulberry32(seed) {
	let a = seed >>> 0;
	return function rand() {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

export const LOAD_TYPES = Object.freeze({
	cartons: { label: 'Cartons', massRange: [180, 520], height: [0.9, 1.4], color: 0xb08a5a },
	drums: { label: '55 gal drums x4', massRange: [700, 880], height: [0.9, 0.9], color: 0x2d5fa8 },
	bags: { label: 'Bagged material', massRange: [900, 1150], height: [0.75, 1.0], color: 0xe4ddcf },
	blocks: { label: 'Concrete block', massRange: [1150, 1400], height: [0.6, 0.75], color: 0x9a9a96 },
	empty: { label: 'Empty pallet', massRange: [0, 0], height: [0, 0], color: 0 },
});

function rowsSpec() {
	// Rack rows run along X. `face` is the side the aisle is on.
	const d = RACK.depth;
	const f = RACK.flue;
	const aisle = 4.0;
	const rows = [];
	let z = -11;
	const push = (face) => {
		rows.push({ id: `R${rows.length + 1}`, zMin: z, zMax: z + d, face });
		z += d;
	};
	push(+1); // single row against the staging area
	z += aisle;
	for (let pair = 0; pair < 3; pair++) {
		push(-1);
		z += f;
		push(+1);
		z += aisle;
	}
	push(-1);
	return rows;
}

export function buildLayout({ seed = 1 } = {}) {
	const rand = mulberry32(seed);
	const building = { minX: -40, maxX: 40, minZ: -25, maxZ: 25, height: 10, wall: 0.3 };

	const docks = [-15, -5, 5, 15].map((x, i) => ({
		id: `D${i + 1}`,
		x,
		doorWidth: 108 * IN,
		doorHeight: 120 * IN,
		levelerLength: 96 * IN,
		levelerWidth: 78 * IN,
		lipLength: 16 * IN,
	}));

	const gradeDoor = { id: 'G1', wall: 'east', z: 10, width: 168 * IN, height: 168 * IN };
	const office = { minX: -40, maxX: -28, minZ: 16, maxZ: 25, height: 3.2, doorZ: 20.5, doorWidth: 0.95 };

	const rows = rowsSpec();
	const rackX0 = -21.92;
	const bays = 16;
	const rackX1 = rackX0 + bays * RACK.bay;

	const aisles = [];
	for (let i = 0; i < rows.length - 1; i++) {
		if (rows[i].face === +1 && rows[i + 1].face === -1) {
			aisles.push({ id: `A${aisles.length + 1}`, zMin: rows[i].zMax, zMax: rows[i + 1].zMin });
		}
	}

	// Rack slots: two pallets per bay per level (floor level included).
	const slots = [];
	for (const row of rows) {
		for (let b = 0; b < bays; b++) {
			for (let lv = 0; lv <= RACK.levels.length; lv++) {
				for (let p = 0; p < 2; p++) {
					const x = rackX0 + b * RACK.bay + RACK.bay * (p === 0 ? 0.27 : 0.73);
					const y = lv === 0 ? 0 : RACK.levels[lv - 1];
					const zc = (row.zMin + row.zMax) / 2;
					slots.push({
						id: `${row.id}-B${String(b + 1).padStart(2, '0')}-L${lv}-P${p + 1}`,
						row: row.id,
						bay: b + 1,
						level: lv,
						position: [x, y, zc],
						// pallet fork entry faces the aisle: pallet local +X points at the aisle
						yaw: row.face === 1 ? -Math.PI / 2 : Math.PI / 2,
						face: row.face,
					});
				}
			}
		}
	}

	const trailers = [
		{ id: 'T-OUT', dock: 'D3', loaded: false, doorsOpen: true },
		{ id: 'T-IN', dock: 'D2', loaded: true, doorsOpen: true },
	].map((t) => {
		const dock = docks.find((d) => d.id === t.dock);
		const rearZ = building.minZ - TRAILER.bumperGap;
		return { ...t, x: dock.x, rearZ, frontZ: rearZ - TRAILER.innerLength };
	});

	const propaneCage = { id: 'LPG-CAGE', x: 42.4, z: 15.2, width: 2.4, depth: 1.0, height: 2.0, fullSlots: 4, emptySlots: 4 };
	const ppeStation = { id: 'PPE', position: [39.5, 1.4, 13.4] };
	const parking = [
		{ id: 'P1', position: [33.5, 0, 19], yaw: Math.PI },
		{ id: 'P2', position: [33.5, 0, 22], yaw: Math.PI },
	];

	// Staging lanes in front of the dock doors.
	const lanes = [];
	for (const dock of docks) {
		for (let k = 0; k < 2; k++) {
			lanes.push({
				id: `${dock.id}-L${k + 1}`,
				dock: dock.id,
				x: dock.x + (k === 0 ? -0.7 : 0.7),
				zMin: -21.6,
				zMax: -13.5,
			});
		}
	}

	// Intersections where the horn must sound: aisle ends, doors, blind corners.
	const hornZones = [];
	for (const a of aisles) {
		const zc = (a.zMin + a.zMax) / 2;
		hornZones.push({ id: `${a.id}-W`, center: [rackX0 - 1.5, zc], radius: 2.2 });
		hornZones.push({ id: `${a.id}-E`, center: [rackX1 + 1.5, zc], radius: 2.2 });
	}
	hornZones.push({ id: 'G1', center: [building.maxX - 1.5, gradeDoor.z], radius: 2.6 });
	hornZones.push({ id: 'OFFICE', center: [office.maxX + 1.2, office.minZ - 1.2], radius: 2.2 });

	const speedZones = [
		{ id: 'building', kind: 'box', min: [building.minX, building.minZ], max: [building.maxX, building.maxZ], limitKmh: 8 },
		...trailers.map((t) => ({
			id: `trailer-${t.id}`,
			kind: 'box',
			min: [t.x - TRAILER.innerWidth / 2, t.frontZ],
			max: [t.x + TRAILER.innerWidth / 2, t.rearZ],
			limitKmh: 4,
		})),
	];

	// Initial pallets.
	const pallets = [];
	const pickLoad = () => {
		const r = rand();
		if (r < 0.5) return 'cartons';
		if (r < 0.68) return 'drums';
		if (r < 0.85) return 'bags';
		return 'blocks';
	};
	const makeLoad = (type) => {
		const t = LOAD_TYPES[type];
		const m = t.massRange[0] + (t.massRange[1] - t.massRange[0]) * rand();
		const h = t.height[0] + (t.height[1] - t.height[0]) * rand();
		return { type, massKg: Math.round(m), height: Math.round(h * 100) / 100 };
	};
	let pid = 0;
	const addPallet = (position, yaw, load, where) => {
		pallets.push({ id: `PAL-${String(++pid).padStart(3, '0')}`, position, yaw, load, where });
	};

	for (const s of slots) {
		// Leave the first two bays of every row empty so put-away tasks have room.
		if (s.bay <= 2) continue;
		if (rand() < 0.45) addPallet(s.position, s.yaw, makeLoad(pickLoad()), s.id);
	}
	// Outbound staging: pallets waiting to go on T-OUT.
	const outLanes = lanes.filter((l) => l.dock === 'D3');
	for (const lane of outLanes) {
		for (let k = 0; k < 3; k++) {
			const z = lane.zMin + 0.75 + k * (PALLET.length + 0.35);
			addPallet([lane.x, 0, z], Math.PI / 2, makeLoad(k === 2 ? 'drums' : 'cartons'), lane.id);
		}
	}
	// Inbound trailer: 2 wide, nose to tail, entry facing the dock.
	const tin = trailers.find((t) => t.id === 'T-IN');
	for (let row = 0; row < 5; row++) {
		for (let side = 0; side < 2; side++) {
			const x = tin.x + (side === 0 ? -0.56 : 0.56);
			const z = tin.rearZ - 1.0 - row * (PALLET.length + 0.08);
			addPallet([x, TRAILER.floorTop, z], Math.PI / 2, makeLoad(pickLoad()), `${tin.id}-row${row + 1}`);
		}
	}
	// A few empties by the grade door and a stack for floor practice.
	for (let k = 0; k < 3; k++) addPallet([26, k * PALLET.height, 3.6], 0, makeLoad('empty'), 'empties');

	return {
		seed,
		building,
		docks,
		gradeDoor,
		office,
		rows,
		aisles,
		rackX0,
		rackX1,
		bays,
		slots,
		trailers,
		propaneCage,
		ppeStation,
		parking,
		lanes,
		hornZones,
		speedZones,
		pallets,
		truckCourt: { minX: -40, maxX: 40, minZ: -64, maxZ: building.minZ, y: -DOCK_HEIGHT },
		apron: { minX: building.maxX, maxX: 60, minZ: -25, maxZ: 30, y: 0 },
	};
}

/**
 * Static boxes for the physics world: { center:[x,y,z], half:[hx,hy,hz], tag }.
 * The renderer draws richer meshes for the same footprint.
 */
export function staticBoxes(L) {
	const out = [];
	const box = (cx, cy, cz, sx, sy, sz, tag) => out.push({ center: [cx, cy, cz], half: [sx / 2, sy / 2, sz / 2], tag });
	const b = L.building;
	const w = b.wall;

	// Floors: warehouse slab, truck court, apron.
	box(0, -0.25, 0, b.maxX - b.minX, 0.5, b.maxZ - b.minZ, 'floor');
	const tc = L.truckCourt;
	box((tc.minX + tc.maxX) / 2, tc.y - 0.25, (tc.minZ + tc.maxZ) / 2, tc.maxX - tc.minX, 0.5, tc.maxZ - tc.minZ, 'court');
	const ap = L.apron;
	box((ap.minX + ap.maxX) / 2, -0.25, (ap.minZ + ap.maxZ) / 2, ap.maxX - ap.minX, 0.5, ap.maxZ - ap.minZ, 'apron');
	// Dock wall face below floor level (the drop into the truck court).
	box(0, -DOCK_HEIGHT / 2, b.minZ - 0.05, b.maxX - b.minX, DOCK_HEIGHT, 0.1, 'dockface');

	// North wall with dock door openings.
	const north = L.docks.map((d) => [d.x - d.doorWidth / 2, d.x + d.doorWidth / 2, d.doorHeight]);
	wallWithOpenings(box, 'x', b.minX, b.maxX, b.minZ - w / 2, w, b.height, north);
	// South wall: solid.
	wallWithOpenings(box, 'x', b.minX, b.maxX, b.maxZ + w / 2, w, b.height, []);
	// West wall: solid.
	wallWithOpenings(box, 'z', b.minZ, b.maxZ, b.minX - w / 2, w, b.height, []);
	// East wall with the grade-level door.
	const g = L.gradeDoor;
	wallWithOpenings(box, 'z', b.minZ, b.maxZ, b.maxX + w / 2, w, b.height, [[g.z - g.width / 2, g.z + g.width / 2, g.height]]);

	// Office block: walls with a door gap on the east side.
	const o = L.office;
	const ow = 0.15;
	box((o.minX + o.maxX) / 2, o.height / 2, o.minZ, o.maxX - o.minX, o.height, ow, 'office');
	box(o.maxX, o.height / 2, (o.minZ + o.doorZ - o.doorWidth / 2) / 2, ow, o.height, o.doorZ - o.doorWidth / 2 - o.minZ, 'office');
	box(o.maxX, o.height / 2, (o.doorZ + o.doorWidth / 2 + o.maxZ) / 2, ow, o.height, o.maxZ - o.doorZ - o.doorWidth / 2, 'office');

	// Racking.
	for (const row of L.rows) {
		for (let k = 0; k <= L.bays; k++) {
			const x = L.rackX0 + k * RACK.bay;
			for (const z of [row.zMin + RACK.upright / 2, row.zMax - RACK.upright / 2]) {
				box(x, RACK.height / 2, z, RACK.upright, RACK.height, RACK.upright, 'rack-upright');
			}
		}
		const len = L.rackX1 - L.rackX0;
		for (const top of RACK.levels) {
			for (const z of [row.zMin + RACK.beamDepth / 2, row.zMax - RACK.beamDepth / 2]) {
				box((L.rackX0 + L.rackX1) / 2, top - RACK.beamHeight / 2, z, len, RACK.beamHeight, RACK.beamDepth, 'rack-beam');
			}
		}
	}

	// Dock bumpers either side of each door (they are what the trailer rests on).
	for (const d of L.docks) {
		for (const s of [-1, 1]) {
			box(d.x + s * (d.doorWidth / 2 - 0.1), -0.25, b.minZ - 0.15, 0.25, 0.3, 0.1, 'bumper');
		}
	}

	// Propane cage frame (walk-around obstacle, open front).
	const c = L.propaneCage;
	box(c.x, c.height / 2, c.z + c.depth / 2, c.width, c.height, 0.05, 'cage');
	box(c.x - c.width / 2, c.height / 2, c.z, 0.05, c.height, c.depth, 'cage');
	box(c.x + c.width / 2, c.height / 2, c.z, 0.05, c.height, c.depth, 'cage');
	box(c.x, c.height, c.z, c.width, 0.05, c.depth, 'cage');

	return out;
}

function wallWithOpenings(box, axis, from, to, at, thick, height, openings) {
	const sorted = [...openings].sort((a, b) => a[0] - b[0]);
	let cur = from;
	const seg = (a, b, y0, y1) => {
		if (b - a < 1e-3 || y1 - y0 < 1e-3) return;
		const mid = (a + b) / 2;
		const len = b - a;
		if (axis === 'x') box(mid, (y0 + y1) / 2, at, len, y1 - y0, thick, 'wall');
		else box(at, (y0 + y1) / 2, mid, thick, y1 - y0, len, 'wall');
	};
	for (const [a, b, h] of sorted) {
		seg(cur, a, 0, height);
		seg(a, b, h, height); // header above the opening
		cur = b;
	}
	seg(cur, to, 0, height);
}

/** Trailer collision shell: floor, walls and nose; open at the rear. */
export function trailerBoxes(t) {
	const T = TRAILER;
	const out = [];
	const box = (cx, cy, cz, sx, sy, sz, tag) => out.push({ center: [cx, cy, cz], half: [sx / 2, sy / 2, sz / 2], tag });
	const zc = (t.rearZ + t.frontZ) / 2;
	const len = T.innerLength;
	const floorThick = 0.25;
	box(t.x, T.floorTop - floorThick / 2, zc, T.innerWidth + 2 * T.wall, floorThick, len, 'trailer-floor');
	for (const s of [-1, 1]) {
		box(t.x + s * (T.innerWidth / 2 + T.wall / 2), T.floorTop + T.innerHeight / 2, zc, T.wall, T.innerHeight, len, 'trailer-wall');
	}
	box(t.x, T.floorTop + T.innerHeight / 2, t.frontZ - T.wall / 2, T.innerWidth, T.innerHeight, T.wall, 'trailer-nose');
	box(t.x, T.floorTop + T.innerHeight + 0.05, zc, T.innerWidth + 2 * T.wall, 0.1, len, 'trailer-roof');
	return out;
}
