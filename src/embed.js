// Embeddable entry: mount the full game into any element.
//
//   import { mountForkliftSimulator } from '@nirholas/forklift-simulator';
//   const game = await mountForkliftSimulator(document.getElementById('app'), { seed: 7 });
//
// This is how three.ws hosts it at /play/forklift.
import './style.css';
import { Game } from './game.js';
import { exposeAgentApi } from './agent/webmcp.js';

export async function mountForkliftSimulator(el, opts = {}) {
	const game = new Game(el, opts);
	await game.start();
	if (opts.agentApi !== false) exposeAgentApi(game);
	return game;
}

export { Game };
export * as sim from './sim/index.js';
