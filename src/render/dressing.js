// Upgrade the procedural warehouse with scanned materials and real props.
// Props are placed only where trucks never drive (walls, office, outside),
// because they are visual only.
import * as THREE from 'three';

export function dressWarehouse(view, lib, layout) {
	const L = layout;
	const b = L.building;
	const W = b.maxX - b.minX;
	const D = b.maxZ - b.minZ;

	// Scanned concrete slab: one texture tile per 4 m.
	const floor = lib.pbrMaterial('concrete_floor_worn_001', { repeat: [W / 4, D / 4], color: 0xd9d6cf, metalness: 0, envMapIntensity: 0.6 });
	if (floor && view.floorMesh) {
		view.floorMesh.material = floor;
	}
	// Walls: UVs are already in world units (1.6 m per tile inside, 2.4 m outside).
	// Painted panels: the scan supplies relief (normal map), paint supplies colour.
	const painted = (color, repeat, rough = 0.55, metal = 0.2) => {
		const m = lib.pbrMaterial('corrugated_iron_02', { repeat, color });
		if (!m) return null;
		m.map = null;
		m.aoMap = null;
		m.roughnessMap = null;
		m.metalnessMap = null;
		m.roughness = rough;
		m.metalness = metal;
		m.needsUpdate = true;
		return m;
	};
	const steelIn = painted(0xe9ebee, [1, 1]);
	if (steelIn && view.wallInner) view.wallInner.material = steelIn;
	const steelOut = painted(0xb9bec6, [0.66, 0.66], 0.5, 0.3);
	if (steelOut && view.wallOuter) view.wallOuter.material = steelOut;
	const block = lib.pbrMaterial('concrete_floor_worn_001', { repeat: [1, 1], color: 0x8e9196, metalness: 0, normalScale: 0.5 });
	if (block && view.wallLower) {
		block.map = null;
		block.aoMap = null;
		block.needsUpdate = true;
		view.wallLower.material = block;
	}
	const tc = L.truckCourt;
	const asphalt = lib.pbrMaterial('asphalt_02', { repeat: [(tc.maxX - tc.minX) / 5, (tc.maxZ - tc.minZ) / 5], metalness: 0 });
	if (asphalt && view.courtMesh) view.courtMesh.material = asphalt;
	const ap = L.apron;
	const apron = lib.pbrMaterial('concrete_floor_worn_001', { repeat: [(ap.maxX - ap.minX) / 4, (ap.maxZ - ap.minZ) / 4], color: 0xc9c4ba, metalness: 0 });
	if (apron && view.apronMesh) view.apronMesh.material = apron;

	const g = new THREE.Group();
	g.name = 'props';
	view.group.add(g);
	const put = (id, x, y, z, ry = 0, opts = {}) => {
		const o = lib.instance(id, opts);
		if (!o) return null;
		o.position.set(x, y, z);
		o.rotation.y = ry;
		g.add(o);
		return o;
	};

	// Office and break area (inside the office block).
	const o = L.office;
	put('metal_office_desk', o.minX + 3.5, 0, o.minZ + 2.2, 0, { size: 1.5, axis: 'x' });
	put('metal_stool_01', o.minX + 3.5, 0, o.minZ + 3.2, 0.4, { height: 0.75 });
	put('steel_frame_shelves_01', o.minX + 0.45, 0, o.minZ + 5.5, Math.PI / 2, { height: 2.0 });
	put('steel_frame_shelves_01', o.minX + 0.45, 0, o.minZ + 7.3, Math.PI / 2, { height: 2.0 });
	put('CoffeeCart_01', o.maxX - 1.5, 0, o.maxZ - 1.0, Math.PI, { height: 1.0 });
	put('metal_trash_can', o.maxX - 0.6, 0, o.minZ + 0.6, 0, { height: 0.7 });
	put('industrial_storage_cart', o.minX + 6.5, 0, o.maxZ - 1.2, 0, { height: 1.0 });
	put('wall_clock', o.maxX + 0.1, 2.6, o.doorZ + 0.9, Math.PI / 2, { size: 0.35 });

	// Along the walls, clear of every travel lane.
	put('metal_trash_can', b.maxX - 0.5, 0, 6.8, 0, { height: 0.7 });
	put('WetFloorSign_01', b.maxX - 0.6, 0, 1.5, -0.5, { height: 0.6 });
	put('hand_truck', 19.8, 0, b.minZ + 0.45, 0.2, { height: 1.2 });
	put('hand_truck', -19.8, 0, b.minZ + 0.45, -0.3, { height: 1.2 });
	for (const [x, z] of [
		[38.9, 23.9],
		[38.2, 24.1],
		[38.6, 23.3],
	])
		put('Barrel_01', x, 0, z, x * 7, { height: 0.88 });
	for (let k = 0; k < 4; k++) put('wooden_crate_01', -39.3, (k % 2) * 0.75, 9 + Math.floor(k / 2) * 1.0, k * 0.2, { size: 0.75, axis: 'y' });
	for (let k = 0; k < 5; k++) put('cardboard_box_01', -27.6 + (k % 3) * 0.6, k > 2 ? 0.45 : 0, 15.2, k, { size: 0.45, axis: 'y' });

	// Security cameras high on the walls, looking down the aisles.
	for (const [x, y, z, ry] of [
		[b.maxX - 0.3, 6, -20, Math.PI],
		[b.minX + 0.3, 6, -20, 0],
		[b.maxX - 0.3, 6, 20, Math.PI],
		[b.minX + 0.3, 6, 12, 0],
	])
		put('security_camera_01', x, y, z, ry, { size: 0.4 });

	// Yard: concrete barriers along the apron edge.
	for (let k = 0; k < 6; k++) put('concrete_road_barrier', ap.maxX - 2, 0, -20 + k * 3.2, Math.PI / 2, { size: 3.0, axis: 'max' });

	// Real fluorescent fixtures under the high-bay panels.
	const fx = lib.merged('mounted_fluorescent_lights', { size: 1.25, axis: 'max' });
	if (fx && view.fixturePositions) {
		const im = new THREE.InstancedMesh(fx.geometry, fx.material, view.fixturePositions.length);
		const m = new THREE.Matrix4();
		view.fixturePositions.forEach(([x, y, z], i) => {
			m.makeRotationY(Math.PI / 2);
			m.setPosition(x, y + 0.05, z);
			im.setMatrixAt(i, m);
		});
		g.add(im);
	}
	return g;
}

/** Drum loads: four real 55-gallon barrels per pallet, merged for instancing. Unit height. */
export function drumLoadGeometry(lib) {
	const barrel = lib.merged('Barrel_01', { height: 1.0 });
	if (!barrel) return null;
	const pos = barrel.geometry.attributes.position.array;
	const nor = barrel.geometry.attributes.normal.array;
	const uv = barrel.geometry.attributes.uv.array;
	const n = pos.length / 3;
	const P = new Float32Array(n * 3 * 4);
	const N = new Float32Array(n * 3 * 4);
	const U = new Float32Array(n * 2 * 4);
	// Barrel diameter scaled from 0.88 m tall drum -> ~0.58 m: fit four on a 48x40 pallet.
	const box = new THREE.Box3().setFromBufferAttribute(barrel.geometry.attributes.position);
	const d = Math.max(box.max.x - box.min.x, box.max.z - box.min.z);
	const xy = 0.56 / d; // horizontal scale so each barrel is 0.56 m wide
	let k = 0;
	for (const sx of [-1, 1]) {
		for (const sz of [-1, 1]) {
			for (let i = 0; i < n; i++) {
				P[(k * n + i) * 3] = pos[i * 3] * xy + sx * 0.3;
				P[(k * n + i) * 3 + 1] = pos[i * 3 + 1];
				P[(k * n + i) * 3 + 2] = pos[i * 3 + 2] * xy + sz * 0.25;
				N.set(nor.subarray(i * 3, i * 3 + 3), (k * n + i) * 3);
				U.set(uv.subarray(i * 2, i * 2 + 2), (k * n + i) * 2);
			}
			k++;
		}
	}
	const geo = new THREE.BufferGeometry();
	geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
	geo.setAttribute('normal', new THREE.BufferAttribute(N, 3));
	geo.setAttribute('uv', new THREE.BufferAttribute(U, 2));
	geo.computeBoundingSphere();
	return { geometry: geo, material: barrel.material };
}
