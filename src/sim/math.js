// Tiny vector/quaternion helpers so the sim has no dependency on three.js
// and runs headless in Node (MCP server, replay verifier, tests).

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const approach = (v, target, maxDelta) => (v < target ? Math.min(target, v + maxDelta) : Math.max(target, v - maxDelta));
export const DEG = Math.PI / 180;

export function quatFromYaw(yaw) {
	return { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) };
}

export function quatFromAxisAngle(ax, ay, az, angle) {
	const s = Math.sin(angle / 2);
	return { x: ax * s, y: ay * s, z: az * s, w: Math.cos(angle / 2) };
}

export function quatMul(a, b) {
	return {
		w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
		x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
		y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
		z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
	};
}

/** Rotate vector v by unit quaternion q. */
export function rotate(q, v) {
	const { x, y, z, w } = q;
	const ix = w * v.x + y * v.z - z * v.y;
	const iy = w * v.y + z * v.x - x * v.z;
	const iz = w * v.z + x * v.y - y * v.x;
	const iw = -x * v.x - y * v.y - z * v.z;
	return {
		x: ix * w + iw * -x + iy * -z - iz * -y,
		y: iy * w + iw * -y + iz * -x - ix * -z,
		z: iz * w + iw * -z + ix * -y - iy * -x,
	};
}

export function invRotate(q, v) {
	return rotate({ x: -q.x, y: -q.y, z: -q.z, w: q.w }, v);
}

export function add(a, b) {
	return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}
export function sub(a, b) {
	return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}
export function scale(a, s) {
	return { x: a.x * s, y: a.y * s, z: a.z * s };
}
export function len(a) {
	return Math.hypot(a.x, a.y, a.z);
}
export function dist2d(ax, az, bx, bz) {
	return Math.hypot(ax - bx, az - bz);
}

/** Yaw (rotation about +Y) of a quaternion, for a frame whose forward is +X. */
export function yawOf(q) {
	const f = rotate(q, { x: 1, y: 0, z: 0 });
	return Math.atan2(-f.z, f.x);
}

export function wrapAngle(a) {
	while (a > Math.PI) a -= 2 * Math.PI;
	while (a < -Math.PI) a += 2 * Math.PI;
	return a;
}

export function v3(x = 0, y = 0, z = 0) {
	return { x, y, z };
}
