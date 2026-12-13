// Download eligible models from the catalogue (assets-catalog/sketchfab.json)
// as GLB into assets-raw/sketchfab/<uid>/ (git-ignored), with metadata for
// attribution. Needs a Sketchfab API token (sketchfab.com/settings/password):
//
//   SKETCHFAB_API_TOKEN=... node scripts/sketchfab-pull.mjs --category forklift --limit 300
//
// Only CC0 / CC-BY / CC-BY-SA models are ever downloaded (decided in the catalogue).
import { mkdirSync, readFileSync, writeFileSync, existsSync, createWriteStream } from 'node:fs';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

const token = process.env.SKETCHFAB_API_TOKEN;
if (!token) {
	console.error('Set SKETCHFAB_API_TOKEN (sketchfab.com/settings/password -> API token).');
	process.exit(2);
}
const arg = (k, d) => {
	const i = process.argv.indexOf(`--${k}`);
	return i > 0 ? process.argv[i + 1] : d;
};
const category = arg('category', 'all');
const limit = Number(arg('limit', 100000));
const maxFaces = Number(arg('max-faces', 2_000_000));
const rows = JSON.parse(readFileSync('assets-catalog/sketchfab.json', 'utf8')).filter((r) => r.eligible && (category === 'all' || r.category === category) && (r.faces || 0) <= maxFaces);
console.log(`${rows.length} eligible in ${category}; pulling up to ${limit}`);
let done = 0;
let failed = 0;
for (const r of rows.slice(0, limit)) {
	const dir = `assets-raw/sketchfab/${r.uid}`;
	if (existsSync(`${dir}/model.glb`)) {
		done++;
		continue;
	}
	try {
		const res = await fetch(`https://api.sketchfab.com/v3/models/${r.uid}/download`, { headers: { Authorization: `Token ${token}` } });
		if (res.status === 429) {
			console.log('rate limited; waiting 60 s');
			await new Promise((ok) => setTimeout(ok, 60000));
			continue;
		}
		if (!res.ok) throw new Error(`${res.status} ${(await res.text()).slice(0, 120)}`);
		const d = await res.json();
		const pick = d.glb || d.gltf;
		if (!pick) throw new Error('no glb/gltf offered');
		mkdirSync(dir, { recursive: true });
		const file = d.glb ? 'model.glb' : 'model.gltf.zip';
		const dl = await fetch(pick.url);
		if (!dl.ok) throw new Error(`download ${dl.status}`);
		await pipeline(Readable.fromWeb(dl.body), createWriteStream(`${dir}/${file}`));
		writeFileSync(`${dir}/meta.json`, JSON.stringify({ ...r, downloadedAt: new Date().toISOString(), format: file }, null, 2));
		done++;
		console.log(`ok ${done} ${r.category} ${r.name} (${r.license}, ${r.author})`);
	} catch (err) {
		failed++;
		console.log(`fail ${r.uid} ${r.name}: ${err.message}`);
	}
	await new Promise((ok) => setTimeout(ok, 700)); // be polite
}
console.log(`done ${done}, failed ${failed}`);
