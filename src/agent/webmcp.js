// Expose the running game to browser agents.
//  - WebMCP (navigator.modelContext), where the browser or an extension provides it
//  - window.forkliftSimulator for scripts and devtools
//  - postMessage RPC so an embedding host (three.ws) can drive and observe it
import { makeTools } from './tools.js';

export function exposeAgentApi(game) {
	const tools = makeTools(() => game.sim);
	const mc = typeof navigator !== 'undefined' ? navigator.modelContext : null;
	if (mc) {
		try {
			if (typeof mc.registerTool === 'function') for (const t of tools) mc.registerTool(t);
			else if (typeof mc.provideContext === 'function') mc.provideContext({ tools });
		} catch (err) {
			console.warn('WebMCP registration failed', err);
		}
	}
	const api = {
		version: 1,
		tools: tools.map(({ name, description, inputSchema }) => ({ name, description, inputSchema })),
		call: async (name, args = {}) => {
			const t = tools.find((x) => x.name === name);
			if (!t) throw new Error(`unknown tool ${name}`);
			return t.execute(args);
		},
		state: () => game.state,
		on: (fn) => game.on(fn),
	};
	globalThis.forkliftSimulator = api;

	// postMessage bridge: { type: 'forklift:call', id, name, args } -> { type: 'forklift:result', id, result | error }
	addEventListener('message', async (ev) => {
		const m = ev.data;
		if (!m || typeof m !== 'object' || m.type !== 'forklift:call') return;
		const reply = (body) => ev.source && ev.source.postMessage({ type: 'forklift:result', id: m.id, ...body }, ev.origin === 'null' ? '*' : ev.origin);
		try {
			reply({ result: await api.call(m.name, m.args) });
		} catch (err) {
			reply({ error: String(err.message || err) });
		}
	});
	if (parent !== globalThis) {
		game.on((e) => {
			if (['objective', 'violation', 'shift-complete', 'run', 'tipover'].includes(e.type)) parent.postMessage({ type: 'forklift:event', event: { ...e, cert: undefined } }, '*');
		});
		parent.postMessage({ type: 'forklift:ready', tools: api.tools }, '*');
	}
	return api;
}
