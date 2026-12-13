// Procedural PBR-ish textures drawn on canvases at startup. No downloads, no
// licences to track, and they tile cleanly. Swappable for scanned CC0 sets
// (ambientCG / Poly Haven) via render/assets.js when present.
import * as THREE from 'three';

const cache = new Map();

function canvas(w, h) {
	const c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
	return [c, c.getContext('2d')];
}

function rng(seed) {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function toTexture(c, { repeat = [1, 1], srgb = true, aniso = 8 } = {}) {
	const t = new THREE.CanvasTexture(c);
	t.wrapS = t.wrapT = THREE.RepeatWrapping;
	t.repeat.set(repeat[0], repeat[1]);
	t.anisotropy = aniso;
	if (srgb) t.colorSpace = THREE.SRGBColorSpace;
	t.needsUpdate = true;
	return t;
}

function noiseFill(ctx, w, h, base, amp, r, dots = 9000, size = 2) {
	ctx.fillStyle = base;
	ctx.fillRect(0, 0, w, h);
	for (let i = 0; i < dots; i++) {
		const v = Math.floor((r() - 0.5) * amp);
		ctx.fillStyle = `rgba(${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${Math.abs(v) / 255})`;
		const s = 1 + r() * size;
		ctx.fillRect(r() * w, r() * h, s, s);
	}
}

/** Polished warehouse concrete: subtle mottling, saw cuts, tyre marks. */
export function concrete() {
	if (cache.has('concrete')) return cache.get('concrete');
	const N = 1024;
	const [c, ctx] = canvas(N, N);
	const r = rng(7);
	noiseFill(ctx, N, N, '#9a9893', 26, r, 60000, 2);
	// Large soft blotches.
	for (let i = 0; i < 60; i++) {
		const g = ctx.createRadialGradient(r() * N, r() * N, 0, r() * N, r() * N, 60 + r() * 200);
		const a = 0.04 + r() * 0.05;
		g.addColorStop(0, `rgba(${r() < 0.5 ? '60,58,54' : '200,198,190'},${a})`);
		g.addColorStop(1, 'rgba(0,0,0,0)');
		ctx.fillStyle = g;
		ctx.fillRect(0, 0, N, N);
	}
	// Tyre scuffs.
	ctx.strokeStyle = 'rgba(30,30,30,0.06)';
	for (let i = 0; i < 26; i++) {
		ctx.lineWidth = 6 + r() * 10;
		ctx.beginPath();
		const x = r() * N;
		const y = r() * N;
		ctx.moveTo(x, y);
		ctx.bezierCurveTo(x + r() * 300 - 150, y + r() * 300, x + r() * 400 - 200, y + r() * 500, x + r() * 600 - 300, y + r() * 600);
		ctx.stroke();
	}
	// Saw-cut control joints at the tile edge.
	ctx.fillStyle = 'rgba(40,40,40,0.55)';
	ctx.fillRect(0, 0, N, 3);
	ctx.fillRect(0, 0, 3, N);
	const map = toTexture(c, { repeat: [1, 1] });
	const rough = roughnessFrom(c, 0.55, 0.25);
	const out = { map, roughnessMap: rough };
	cache.set('concrete', out);
	return out;
}

function roughnessFrom(src, base, amp) {
	const N = src.width;
	const [c, ctx] = canvas(N, N);
	ctx.drawImage(src, 0, 0);
	const img = ctx.getImageData(0, 0, N, N);
	const d = img.data;
	for (let i = 0; i < d.length; i += 4) {
		const l = (d[i] + d[i + 1] + d[i + 2]) / 765;
		const v = Math.max(0, Math.min(1, base + (0.5 - l) * amp * 2)) * 255;
		d[i] = d[i + 1] = d[i + 2] = v;
	}
	ctx.putImageData(img, 0, 0);
	return toTexture(c, { srgb: false });
}

export function asphalt() {
	if (cache.has('asphalt')) return cache.get('asphalt');
	const N = 512;
	const [c, ctx] = canvas(N, N);
	const r = rng(11);
	noiseFill(ctx, N, N, '#3b3c3e', 60, r, 40000, 1.5);
	for (let i = 0; i < 25; i++) {
		ctx.strokeStyle = 'rgba(15,15,15,0.4)';
		ctx.lineWidth = 1;
		ctx.beginPath();
		let x = r() * N;
		let y = r() * N;
		ctx.moveTo(x, y);
		for (let k = 0; k < 8; k++) {
			x += r() * 30 - 15;
			y += r() * 30 - 15;
			ctx.lineTo(x, y);
		}
		ctx.stroke();
	}
	const out = { map: toTexture(c), roughnessMap: roughnessFrom(c, 0.9, 0.1) };
	cache.set('asphalt', out);
	return out;
}

/** Corrugated metal wall panel: vertical ribs. Returns map + normalMap. */
export function corrugated(color = '#c9ccd0') {
	const key = `corr-${color}`;
	if (cache.has(key)) return cache.get(key);
	const W = 256;
	const H = 256;
	const [c, ctx] = canvas(W, H);
	const [n, nctx] = canvas(W, H);
	const r = rng(3);
	ctx.fillStyle = color;
	ctx.fillRect(0, 0, W, H);
	const ribs = 8;
	for (let x = 0; x < W; x++) {
		const ph = ((x / W) * ribs) % 1;
		const slope = Math.sin(ph * Math.PI * 2);
		const shade = 0.9 + 0.1 * Math.cos(ph * Math.PI * 2);
		ctx.fillStyle = `rgba(0,0,0,${(1 - shade) * 1.6})`;
		ctx.fillRect(x, 0, 1, H);
		const nx = Math.round(128 + slope * 90);
		nctx.fillStyle = `rgb(${nx},128,255)`;
		nctx.fillRect(x, 0, 1, H);
	}
	for (let i = 0; i < 400; i++) {
		ctx.fillStyle = `rgba(80,70,60,${r() * 0.05})`;
		ctx.fillRect(r() * W, r() * H, 2 + r() * 8, 1 + r() * 30);
	}
	const out = { map: toTexture(c), normalMap: toTexture(n, { srgb: false }) };
	cache.set(key, out);
	return out;
}

export function wood() {
	if (cache.has('wood')) return cache.get('wood');
	const W = 256;
	const H = 64;
	const [c, ctx] = canvas(W, H);
	const r = rng(5);
	ctx.fillStyle = '#b89668';
	ctx.fillRect(0, 0, W, H);
	for (let y = 0; y < H; y++) {
		const v = Math.sin(y * 0.45 + Math.sin(y * 0.07) * 4) * 0.5 + 0.5;
		ctx.fillStyle = `rgba(90,60,30,${0.05 + v * 0.12})`;
		ctx.fillRect(0, y, W, 1);
	}
	for (let i = 0; i < 8; i++) {
		ctx.fillStyle = 'rgba(70,45,20,0.35)';
		ctx.beginPath();
		ctx.ellipse(r() * W, r() * H, 3 + r() * 4, 1.5 + r() * 2, 0, 0, Math.PI * 2);
		ctx.fill();
	}
	const out = { map: toTexture(c) };
	cache.set('wood', out);
	return out;
}

export function cardboard() {
	if (cache.has('cardboard')) return cache.get('cardboard');
	const N = 256;
	const [c, ctx] = canvas(N, N);
	const r = rng(9);
	noiseFill(ctx, N, N, '#b48a58', 20, r, 6000, 1);
	// One carton face: edge shading, centre tape seam and a shipping label.
	const edge = ctx.createLinearGradient(0, 0, N, 0);
	edge.addColorStop(0, 'rgba(60,40,15,0.25)');
	edge.addColorStop(0.08, 'rgba(0,0,0,0)');
	edge.addColorStop(0.92, 'rgba(0,0,0,0)');
	edge.addColorStop(1, 'rgba(60,40,15,0.25)');
	ctx.fillStyle = edge;
	ctx.fillRect(0, 0, N, N);
	ctx.fillStyle = 'rgba(220,200,160,0.55)';
	ctx.fillRect(0, N / 2 - 10, N, 20);
	ctx.fillStyle = '#f2f0ea';
	ctx.fillRect(N * 0.58, N * 0.62, 70, 46);
	ctx.fillStyle = '#222';
	for (let b = 0; b < 18; b++) ctx.fillRect(N * 0.58 + 6 + b * 3.2, N * 0.62 + 24, b % 3 === 0 ? 2 : 1, 16);
	ctx.font = 'bold 10px Arial';
	ctx.fillText('THIS SIDE UP ↑', N * 0.06, N * 0.14);
	const out = { map: toTexture(c) };
	cache.set('cardboard', out);
	return out;
}

/** Diagonal hazard stripes (yellow/black), e.g. dock edges and bumpers. */
export function hazard() {
	if (cache.has('hazard')) return cache.get('hazard');
	const N = 128;
	const [c, ctx] = canvas(N, N);
	ctx.fillStyle = '#f2c200';
	ctx.fillRect(0, 0, N, N);
	ctx.fillStyle = '#111';
	for (let i = -N; i < N * 2; i += 32) {
		ctx.beginPath();
		ctx.moveTo(i, 0);
		ctx.lineTo(i + 16, 0);
		ctx.lineTo(i + 16 + N, N);
		ctx.lineTo(i + N, N);
		ctx.fill();
	}
	const out = { map: toTexture(c) };
	cache.set('hazard', out);
	return out;
}

/** A sign or label rendered to a texture. */
export function signTexture(lines, { w = 512, h = 256, bg = '#f4f4f0', fg = '#111', border = '#111', accent = null } = {}) {
	const [c, ctx] = canvas(w, h);
	ctx.fillStyle = bg;
	ctx.fillRect(0, 0, w, h);
	if (accent) {
		ctx.fillStyle = accent;
		ctx.fillRect(0, 0, w, h * 0.3);
	}
	ctx.strokeStyle = border;
	ctx.lineWidth = 10;
	ctx.strokeRect(8, 8, w - 16, h - 16);
	ctx.fillStyle = fg;
	ctx.textAlign = 'center';
	ctx.textBaseline = 'middle';
	const n = lines.length;
	lines.forEach((ln, i) => {
		const size = typeof ln === 'object' ? ln.size : Math.min(h / (n + 0.6), 90);
		const text = typeof ln === 'object' ? ln.text : ln;
		ctx.fillStyle = typeof ln === 'object' && ln.color ? ln.color : fg;
		ctx.font = `bold ${size}px "Helvetica Neue", Arial, sans-serif`;
		// Shrink to fit the sign width.
		const wText = ctx.measureText(text).width;
		if (wText > w * 0.9) ctx.font = `bold ${Math.floor((size * w * 0.9) / wText)}px "Helvetica Neue", Arial, sans-serif`;
		ctx.fillText(text, w / 2, (h * (i + 0.5 + (accent && i === 0 ? -0.15 : 0))) / n + (n === 1 ? 0 : 0));
	});
	const t = toTexture(c);
	t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
	return t;
}

/** Tire sidewall/tread texture for pneumatic forklift tyres. */
export function tread() {
	if (cache.has('tread')) return cache.get('tread');
	const W = 256;
	const H = 64;
	const [c, ctx] = canvas(W, H);
	ctx.fillStyle = '#1b1b1c';
	ctx.fillRect(0, 0, W, H);
	ctx.fillStyle = '#0c0c0c';
	for (let x = 0; x < W; x += 16) {
		ctx.beginPath();
		ctx.moveTo(x, 0);
		ctx.lineTo(x + 6, 0);
		ctx.lineTo(x + 14, H / 2);
		ctx.lineTo(x + 6, H);
		ctx.lineTo(x, H);
		ctx.lineTo(x + 8, H / 2);
		ctx.fill();
	}
	const out = { map: toTexture(c) };
	cache.set('tread', out);
	return out;
}
