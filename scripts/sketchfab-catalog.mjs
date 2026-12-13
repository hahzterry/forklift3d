// Build a catalogue of downloadable Sketchfab models for a query, keeping only
// licences that allow redistribution in a public repo (CC0, CC-BY, CC-BY-SA).
// Public search API: no token needed. Usage: node scripts/sketchfab-catalog.mjs "forklift" [more queries...]
import { writeFileSync, mkdirSync } from 'node:fs';

const OK = new Set(['cc0', 'by', 'by-sa']);
const LABEL_TO_SLUG = { 'CC0 Public Domain': 'cc0', 'CC Attribution': 'by', 'CC Attribution-ShareAlike': 'by-sa' };
const slugOf = (lic) => (lic ? lic.slug || LABEL_TO_SLUG[lic.label] || lic.label : null);
// Ripped or trademark-heavy content that a CC tag does not make redistributable.
const BLOCK = /call of duty|\bcod\b|halo|half[- ]?life|gta|grand theft|fortnite|minecraft|roblox|pubg|battlefield|counter[- ]?strike|\bcs:?go\b|fallout|starcraft|ripped|from the game|game rip|lego/i;

function categorise(t) {
	if (/forklift|fork lift|reach truck|order picker|stacker|pallet (jack|truck)|hand pallet|telehandler/i.test(t)) return 'forklift';
	if (/trailer|semi|tractor unit|lorry|truck cab|big rig/i.test(t)) return 'truck';
	if (/rack|shelv|shelf/i.test(t)) return 'racking';
	if (/pallet/i.test(t)) return 'pallet';
	if (/dock|loading bay|leveler|roller door|shutter/i.test(t)) return 'dock';
	if (/warehouse|factory|hangar|storage|industrial/i.test(t)) return 'warehouse';
	if (/propane|lpg|gas cylinder|gas tank/i.test(t)) return 'lpg';
	return 'other';
}

async function search(q) {
	const out = [];
	let url = `https://api.sketchfab.com/v3/search?type=models&q=${encodeURIComponent(q)}&downloadable=true&count=24&sort_by=-likeCount`;
	while (url && out.length < 480) {
		const r = await fetch(url, { headers: { 'User-Agent': 'forklift-simulator-asset-catalog' } });
		if (!r.ok) throw new Error(`${r.status} ${await r.text()}`);
		const d = await r.json();
		out.push(...d.results);
		url = d.next;
	}
	return out;
}

const queries = process.argv.slice(2).length ? process.argv.slice(2) : ['forklift'];
const seen = new Map();
for (const q of queries) for (const m of await search(q)) seen.set(m.uid, { ...m, _query: q });
const all = [...seen.values()];
const rows = all.map((m) => {
	const lic = slugOf(m.license);
	const text = `${m.name} ${m.description || ''} ${(m.tags || []).map((t) => t.name).join(' ')}`;
	const eligible = OK.has(lic) && !BLOCK.test(text);
	return {
		uid: m.uid,
		name: m.name,
		author: m.user?.displayName || m.user?.username,
		authorUrl: m.user?.profileUrl,
		url: m.viewerUrl,
		license: lic,
		licenseLabel: m.license?.label,
		faces: m.faceCount,
		vertices: m.vertexCount,
		animated: m.animationCount > 0,
		likes: m.likeCount,
		thumbnail: (m.thumbnails?.images || []).sort((a, b) => b.width - a.width).find((i) => i.width <= 1024)?.url,
		eligible,
		reason: eligible ? '' : !OK.has(lic) ? `licence ${lic}` : 'blocked: game rip / trademark',
		category: categorise(text),
		query: m._query,
	};
});
rows.sort((a, b) => Number(b.eligible) - Number(a.eligible) || b.likes - a.likes);
mkdirSync('assets-catalog', { recursive: true });
writeFileSync('assets-catalog/sketchfab.json', JSON.stringify(rows, null, 2));
const by = {};
for (const r of rows) by[r.license] = (by[r.license] || 0) + 1;
console.log('total', rows.length, 'eligible', rows.filter((r) => r.eligible).length, by);
