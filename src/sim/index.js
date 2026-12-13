// Headless simulation entry point. No three.js, no DOM: runs in Node and in the browser.
export { Sim, DT } from './world.js';
export { TRUCKS, LPG_PNEUMATIC_25, LPG_CUSHION_25, LPG_CYLINDER, PALLET, deratedCapacityKg } from './specs.js';
export { RULES } from './safety.js';
export { INSPECTION_POINTS, OPERATIONAL_CHECKS } from './tasks.js';
export { buildLayout } from './layout.js';
