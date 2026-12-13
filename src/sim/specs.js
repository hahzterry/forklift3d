// Truck specifications. Units are SI unless a field name says otherwise.
//
// Numbers follow the published spec sheet and operator's manual of a typical
// 5,000 lb (2.5 t) LPG pneumatic-tire counterbalance truck, ITSDF/OSHA class V
// (Toyota 8FGU25 class; sources in docs/research/operations.md). The model is
// generic: no manufacturer branding.
//
// Local truck frame used everywhere in the sim:
//   origin  = centre of the front (drive) axle, at floor level
//   +X      = forward, towards the forks
//   +Y      = up
//   +Z      = operator's right

const IN = 0.0254;
const LB = 0.45359237;
const MPH = 0.44704;

export const LPG_PNEUMATIC_25 = Object.freeze({
	id: 'lpg-pneumatic-2500',
	name: 'LPG Counterbalance 2.5 t (5,000 lb), pneumatic tires, triplex mast',
	itsdfClass: 'V',
	fuel: 'lpg',

	// Data plate (FSV triplex, 189 in max fork height, wide tread)
	capacityKg: 5000 * LB, // rated capacity at the rated load centre
	loadCentre: 24 * IN,
	loadDistance: 18.5 * IN, // front axle centreline to fork face
	maxForkHeight: 189 * IN,
	freeLift: 62.2 * IN, // fork travel before the inner mast rises
	truckMassKg: 7840 * LB,
	// Capacity at the rated load centre vs fork height (Toyota FSV mast table).
	derate: [
		[0, 1],
		[170.5 * IN, 1],
		[189 * IN, 4850 / 5000],
	],

	// Geometry
	wheelbase: 65 * IN,
	frontTread: 37.8 * IN,
	rearTread: 38.0 * IN,
	driveTireRadius: (26.5 * IN) / 2, // 7.00-12
	steerTireRadius: (21.5 * IN) / 2, // 6.00-9
	driveTireWidth: 7 * IN,
	steerTireWidth: 6 * IN,
	overallWidth: 45.3 * IN,
	lengthToForkFace: 103.9 * IN,
	overheadGuardHeight: 83.1 * IN,
	loweredMastHeight: 84.5 * IN,
	mastToFrontAxle: 18.5 * IN - 0.12, // mast tilt pivot; fork face is 0.12 m ahead of it
	forkLength: 42 * IN,
	forkWidth: 5 * IN,
	forkThickness: 1.6 * IN,
	forkSpread: 0.8, // outer edges, adjustable 10-40 in
	carriageWidth: 1.0,
	seatHeight: 1.12,
	eyeHeightSeated: 1.98,
	maxSteerAngle: (80 * Math.PI) / 180,
	outsideTurningRadius: 87.5 * IN,

	// Drivetrain: 1-speed powershift with torque converter
	maxSpeedUnloaded: 11.2 * MPH,
	maxSpeedLoaded: 10.9 * MPH,
	maxTractiveForce: 7200, // N, tuned so 0-10 mph takes ~4 s empty (spec drawbar pull 4,250 lb is at stall)
	serviceBrakeForce: 13000, // N total on the drive axle: ~0.4 g empty
	gradeabilityPct: 34,

	// Hydraulics (main pump driven by the engine)
	liftSpeedLoaded: 0.6,
	liftSpeedUnloaded: 0.64,
	lowerSpeedLoaded: 0.5,
	lowerSpeedUnloaded: 0.5,
	tiltForwardDeg: 6,
	tiltBackDeg: 6, // FSV triplex: 6/6 (duplex V/FV masts are 6/11)
	tiltSpeedDegPerS: 4, // estimate: not published
	sideShift: 0.1,
	sideShiftSpeed: 0.08,

	// LPG engine (2.2 L inline-4 class: 51 hp at 2,570 rpm)
	idleRpm: 750,
	maxRpm: 2570,
	fuelBurnKgPerHourIdle: 1.1, // ~0.6 gal/h
	fuelBurnKgPerHourFull: 3.6, // ~2 gal/h with hydraulics working
	lineDrainSeconds: 9,

	// Safety equipment
	seatbeltInterlock: false, // older trucks: no interlock, rules still apply
	operatorPresence: true, // seat switch locks travel and hydraulics
	backupAlarm: true,
	blueSpot: true,

	// Mass breakdown (kg). Tuned so the unloaded CG sits 40.3 in behind the
	// front axle, as the published axle loads (2,980 / 4,860 lb) require.
	masses: {
		counterweight: 1640,
		frame: 1080,
		mastAndCarriage: 680,
		engine: 160,
	},
});

export const LPG_CUSHION_25 = LPG_PNEUMATIC_25; // alias kept for older imports

// LPG forklift cylinder: DOT 33.5 lb, aluminium or steel, vapour/liquid
// withdrawal via the locating pin orientation.
export const LPG_CYLINDER = Object.freeze({
	propaneCapacityKg: 33.5 * LB,
	tareKg: 24 * LB, // aluminium; steel is ~35 lb
	lengthM: 27.5 * IN,
	diameterM: 12.2 * IN,
});

// GMA 48 x 40 in stringer pallet. Forks enter along the 48 in length.
export const PALLET = Object.freeze({
	length: 48 * IN, // along fork direction
	width: 40 * IN,
	height: 5.6 * IN,
	deckThickness: 0.016,
	stringerWidth: 1.5 * IN,
	massKg: 22,
});

export const TRUCKS = Object.freeze({
	[LPG_PNEUMATIC_25.id]: LPG_PNEUMATIC_25,
});

export const UNITS = { IN, LB, MPH };

/** Rated capacity at a given fork height and load-centre distance (data-plate derate). */
export function deratedCapacityKg(spec, forkHeight, loadCentre) {
	let frac = 1;
	const table = spec.derate;
	for (let i = 1; i < table.length; i++) {
		const [h0, f0] = table[i - 1];
		const [h1, f1] = table[i];
		if (forkHeight <= h1) {
			const t = Math.max(0, (forkHeight - h0) / (h1 - h0 || 1));
			frac = f0 + (f1 - f0) * t;
			break;
		}
		frac = f1;
	}
	// Constant moment about the front axle: W(LC) = W_rated (d + LC_rated) / (d + LC).
	const lc = Math.max(loadCentre, spec.loadCentre);
	const ld = spec.loadDistance;
	return (spec.capacityKg * frac * (ld + spec.loadCentre)) / (ld + lc);
}
