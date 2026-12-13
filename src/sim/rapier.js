// One place that loads Rapier, in the browser and in Node alike. The compat
// build embeds its WASM, so no bundler config or file serving is needed.
import RAPIER from '@dimforge/rapier3d-compat';

let ready = null;

export function loadRapier() {
	if (!ready) ready = RAPIER.init().then(() => RAPIER);
	return ready;
}

export { RAPIER };
