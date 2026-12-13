
import { PALLET } from './specs.js';

export const TASK_VERSION = 'wj-shift-v2';

export const INSPECTION_POINTS = Object.freeze([
    {
        id: 'tires',
        label: 'Tires and wheels',
        at: { x: 0, y: .3, z: -.72 },
    },
    {
        id: 'forks',
        label: 'Forks and locking pins',
        at: { x: 1, y: .2, z: 0 },
    },
    {
        id: 'chains',
        label: 'Lift chains and mast',
        at: { x: .55, y: 1.5, z: 0 },
    },
    {
        id: 'hoses',
        label: 'Hydraulic hoses and cylinders',
        at: { x: .3, y: .9, z: .45 },
    },
    {
        id: 'guard',
        label: 'Overhead guard and backrest',
        at: { x: -.5, y: 2.1, z: .55 },
    },
    {
        id: 'plate',
        label: 'Capacity data plate',
        at: { x: -.2, y: 1.2, z: -.55 },
    },
    {
        id: 'fluids',
        label: 'Engine and hydraulic fluids',
        at: { x: -1.1, y: 1, z: .55 },
    },
    {
        id: 'lpg',
        label: 'LPG cylinder and connections',
        at: { x: -1.5, y: 1.4, z: .6 },
    },
]);

export const OPERATIONAL_CHECKS = Object.freeze([
    { id: 'horn', label: 'Horn' },
    { id: 'lights', label: 'Lights and strobe' },
    { id: 'service-brake', label: 'Service brake' },
    { id: 'parking-brake', label: 'Parking brake' },
    { id: 'steering', label: 'Steering lock to lock' },
    { id: 'hydraulics', label: 'Lift, lower and tilt' },
]);

export const MISSION_REWARDS = Object.freeze({
    ppe: 25,
    inspect: 100,
    lpg: 100,
    'dock-prep': 75,
    unload: 200,
    putaway: 200,
    load: 250,
    park: 50,
});

const INSPECTION_IDS = new Set(
    INSPECTION_POINTS.map(p => p.id)
);

const TOTAL_CHECKS =
    INSPECTION_POINTS.length +
    OPERATIONAL_CHECKS.length;

const clamp = (n, min, max) =>
    Math.max(min, Math.min(max, n));

export class Tasks {

    constructor(sim) {
        this.sim = sim;

        this.inspected = new Set();
        this.operational = new Set();
        this.done = new Map();

        this.startedAt = sim.time || 0;
        this.completedAt = null;

        this.xp = 0;

        this._steerSides = new Set();
        this._lifted = false;
        this._lowered = false;
        this._tilted = false;

        this._brakeTest = null;
        this._parkingTest = 0;

        this.objectives = buildShift(sim);
    }

    inspectionDone() {
        return (
            INSPECTION_POINTS.every(
                p => this.inspected.has(p.id)
            ) &&
            OPERATIONAL_CHECKS.every(
                p => this.operational.has(p.id)
            )
        );
    }

    markInspected(id) {

        if (
            !INSPECTION_IDS.has(id) ||
            this.inspected.has(id)
        ) {
            return false;
        }

        this.inspected.add(id);

        this.sim.emit('inspected', {
            id,
            completed: this.inspected.size,
            total: INSPECTION_POINTS.length,
        });

        return true;
    }

    markOperational(id) {

        if (
            this.operational.has(id) ||
            !OPERATIONAL_CHECKS.some(p => p.id === id)
        ) {
            return false;
        }

        this.operational.add(id);

        this.sim.emit('operational-check', {
            id,
            completed: this.operational.size,
            total: OPERATIONAL_CHECKS.length,
        });

        return true;
    }

    get completedCount() {
        return this.objectives.filter(
            o => this.done.has(o.id)
        ).length;
    }

    get completionPercent() {

        if (!this.objectives.length) return 0;

        return Math.round(
            this.completedCount /
            this.objectives.length * 100
        );
    }

    get complete() {
        return (
            this.objectives.length > 0 &&
            this.completedCount === this.objectives.length
        );
    }

    get elapsedSeconds() {

        return Math.max(
            0,
            (this.completedAt ?? this.sim.time) -
            this.startedAt
        );
    }

    get currentObjective() {

        return this.objectives.find(
            o => !this.done.has(o.id)
        ) || null;
    }

    _checkOperational(dt) {

        const t = this.sim.playerTruck;

        if (!t || !t.seated) {
            this._brakeTest = null;
            this._parkingTest = 0;
            return;
        }

        const c = t.controls;

        const speed = Math.abs(t.speed);

        if (t.horn) {
            this.markOperational('horn');
        }

        if (t.lights) {
            this.markOperational('lights');
        }

        // Observe actual deceleration during braking.

        if (c.brake > .6) {

            if (
                !this._brakeTest &&
                speed > .3
            ) {
                this._brakeTest = {
                    initialSpeed: speed,
                };
            }

            if (
                this._brakeTest &&
                speed <= .1 &&
                this._brakeTest.initialSpeed > .3
            ) {
                this.markOperational('service-brake');
            }

        } else {
            this._brakeTest = null;
        }

        // Parking brake must hold the truck stationary.

        if (
            t.parkingBrake &&
            t.engine === 'running' &&
            t.direction !== 'N' &&
            c.accelerator > .3 &&
            speed < .1
        ) {
            this._parkingTest += dt;

            if (this._parkingTest >= .5) {
                this.markOperational('parking-brake');
            }

        } else {
            this._parkingTest = 0;
        }

        if (
            Math.abs(t.steerAngle) >
            t.spec.maxSteerAngle * .9
        ) {
            this._steerSides.add(
                Math.sign(t.steerAngle)
            );
        }

        if (this._steerSides.size === 2) {
            this.markOperational('steering');
        }

        if (t.forkHeight > .5) {
            this._lifted = true;
        }

        if (
            this._lifted &&
            t.forkHeight <= .3
        ) {
            this._lowered = true;
        }

        if (Math.abs(t.tilt) > .05) {
            this._tilted = true;
        }

        if (
            this._lifted &&
            this._lowered &&
            this._tilted
        ) {
            this.markOperational('hydraulics');
        }
    }

    check(dt = 0) {

        if (this.complete) return;

        this._checkOperational(
            clamp(Number(dt) || 0, 0, .1)
        );

        const sim = this.sim;

        for (const objective of this.objectives) {

            if (this.done.has(objective.id)) {
                continue;
            }

            const requirements =
                objective.requires || [];

            if (
                !requirements.every(
                    id => this.done.has(id)
                )
            ) {
                continue;
            }

            if (!objective.check(sim)) {
                continue;
            }

            this.done.set(
                objective.id,
                sim.time
            );

            const xp =
                MISSION_REWARDS[objective.id] || 0;

            this.xp += xp;

            sim.emit('objective', {
                id: objective.id,
                title: objective.title,
                xp,
                totalXP: this.xp,
                completed: this.completedCount,
                total: this.objectives.length,
                percent: this.completionPercent,
            });
        }

        if (this.complete) {

            this.completedAt = sim.time;

            sim.emit('shift-finished', {
                version: TASK_VERSION,
                duration: this.elapsedSeconds,
                xp: this.xp,
                completed: this.completedCount,
            });
        }
    }

    snapshot() {

        const current = this.currentObjective;

        return {
            version: TASK_VERSION,

            objectives: this.objectives.map(o => ({
                id: o.id,
                title: o.title,
                detail: o.detail,
                done: this.done.has(o.id),
                current: current?.id === o.id,

                locked: !(o.requires || []).every(
                    id => this.done.has(id)
                ),

                xp: MISSION_REWARDS[o.id] || 0,

                completedAt:
                    this.done.get(o.id) ?? null,

                progress: o.progress
                    ? o.progress(this.sim)
                    : null,
            })),

            inspected: [...this.inspected],
            operational: [...this.operational],

            inspectionPoints:
                INSPECTION_POINTS.map(p => ({
                    id: p.id,
                    label: p.label,
                    done: this.inspected.has(p.id),
                })),

            operationalChecks:
                OPERATIONAL_CHECKS.map(p => ({
                    id: p.id,
                    label: p.label,
                    done: this.operational.has(p.id),
                })),

            completed: this.completedCount,
            total: this.objectives.length,
            percent: this.completionPercent,
            complete: this.complete,
            current: current?.id || null,
            elapsedSeconds: this.elapsedSeconds,
            xp: this.xp,
        };
    }
}

// =========================================================
// PALLET TRACKING
// =========================================================

function isCarried(p, sim) {

    for (const truck of sim.trucks.values()) {

        if (truck.carried.has(p.id)) {
            return true;
        }
    }

    return false;
}

function settled(p, sim) {

    const v = p.body.linvel();

    return (
        Math.hypot(v.x, v.y, v.z) < .05 &&
        !isCarried(p, sim)
    );
}

function palletsInBox(
    sim,
    minX,
    maxX,
    minZ,
    maxZ,
    minY = -1,
    maxY = 5
) {

    const out = [];

    for (const p of sim.pallets.values()) {

        const t = p.body.translation();

        if (
            t.x >= minX &&
            t.x <= maxX &&
            t.z >= minZ &&
            t.z <= maxZ &&
            t.y >= minY &&
            t.y <= maxY
        ) {
            out.push(p);
        }
    }

    return out;
}

function stagedInbound(sim, lanes, ids) {

    const found = new Set();

    for (const lane of lanes) {

        const pallets = palletsInBox(
            sim,
            lane.x - .9,
            lane.x + .9,
            lane.zMin - 1,
            lane.zMax + 1,
            -.1,
            .4
        );

        for (const p of pallets) {

            if (
                ids.has(p.id) &&
                settled(p, sim)
            ) {
                found.add(p.id);
            }
        }
    }

    return found;
}

function dockReady(sim, dockId) {

    const d = sim.docks.get(dockId);

    return !!(
        d &&
        d.restraint &&
        d.doorOpen &&
        d.leveler
    );
}

function countPutaway(sim, ids) {

    let count = 0;

    const L = sim.layout;

    for (const p of sim.pallets.values()) {

        if (
            !ids.has(p.id) ||
            !settled(p, sim)
        ) {
            continue;
        }

        const t = p.body.translation();

        if (t.y < 1.5) continue;

        if (
            t.x < L.rackX0 ||
            t.x > L.rackX0 + 2 * 2.7432 + .05
        ) {
            continue;
        }

        const inRack = L.rows.some(
            r =>
                t.z > r.zMin - .2 &&
                t.z < r.zMax + .2
        );

        if (inRack) count++;
    }

    return count;
}

// =========================================================
// WAREHOUSE SHIFT MISSIONS
// =========================================================

function buildShift(sim) {

    const L = sim.layout;

    const tin = L.trailers.find(
        t => t.id === 'T-IN'
    );

    const tout = L.trailers.find(
        t => t.id === 'T-OUT'
    );

    if (!tin || !tout) {
        throw new Error(
            'Warehouse layout requires T-IN and T-OUT.'
        );
    }

    const inLanes = L.lanes.filter(
        lane => lane.dock === tin.dock
    );

    const outLanes = L.lanes.filter(
        lane => lane.dock === tout.dock
    );

    const inboundIds = new Set(
        L.pallets.filter(
            p => String(p.where || '').startsWith('T-IN')
        ).map(p => p.id)
    );

    // Identify outbound pallets from their initial
    // physical staging positions.

    const outboundIds = new Set();

    for (const lane of outLanes) {

        const pallets = palletsInBox(
            sim,
            lane.x - .9,
            lane.x + .9,
            lane.zMin - 1,
            lane.zMax + 1,
            -.1,
            .5
        );

        for (const p of pallets) {

            if (!inboundIds.has(p.id)) {
                outboundIds.add(p.id);
            }
        }
    }

    const inboundTarget = inboundIds.size || 10;
    const outboundTarget = 6;
    const putawayTarget = 4;

    function outboundLoaded(s) {

        const trailer = s.trailers.get(tout.id);

        if (!trailer) return 0;

        const front = trailer.frontZ();
        const rear = trailer.rearZ();

        return palletsInBox(
            s,
            tout.x - 1.35,
            tout.x + 1.35,
            Math.min(front, rear),
            Math.max(front, rear),
            -.5,
            1
        ).filter(
            p =>
                outboundIds.has(p.id) &&
                settled(p, s)
        ).length;
    }

    return [
        {
            id: 'ppe',
            title: '01 — Gear Up',
            detail:
                'Collect gloves and safety glasses at the PPE station.',

            check: s =>
                s.operator.ppe.gloves &&
                s.operator.ppe.glasses,
        },

        {
            id: 'inspect',
            title: '02 — Safety Inspection',

            requires: ['ppe'],

            detail:
                'Complete all visual and operational inspection checks.',

            check: s =>
                s.tasks.inspectionDone(),

            progress: s =>
                `${s.tasks.inspected.size +
                s.tasks.operational.size}/${TOTAL_CHECKS}`,
        },

        {
            id: 'lpg',
            title: '03 — Refuel the Forklift',

            requires: ['ppe'],

            detail:
                'Complete the simulated LPG cylinder replacement procedure.',

            check: s => {

                const t = s.playerTruck;

                return (
                    s.lpg.fuelFraction(t) > .9 &&
                    s.lpg.supplyFor(t).ok &&
                    t.engine === 'running'
                );
            },
        },

        {
            id: 'dock-prep',
            title: '04 — Secure the Dock',

            detail:
                `Prepare inbound dock ${tin.dock}: restraint, door and leveler.`,

            check: s =>
                dockReady(s, tin.dock),
        },

        {
            id: 'unload',
            title: '05 — Inbound Challenge',

            requires: ['dock-prep'],

            detail:
                `Unload ${inboundTarget} inbound pallets into the staging lanes.`,

            check: s =>
                stagedInbound(
                    s,
                    inLanes,
                    inboundIds
                ).size >= inboundTarget,

            progress: s =>
                `${stagedInbound(
                    s,
                    inLanes,
                    inboundIds
                ).size}/${inboundTarget}`,
        },

        {
            id: 'putaway',
            title: '06 — Putaway Master',

            requires: ['unload'],

            detail:
                'Store four inbound pallets in the designated rack area.',

            check: s =>
                countPutaway(
                    s,
                    inboundIds
                ) >= putawayTarget,

            progress: s =>
                `${Math.min(
                    putawayTarget,
                    countPutaway(s, inboundIds)
                )}/${putawayTarget}`,
        },

        {
            id: 'load',
            title: '07 — Outbound Challenge',

            detail:
                `Secure ${tout.dock} and load six outbound staging pallets.`,

            check: s =>
                dockReady(s, tout.dock) &&
                outboundLoaded(s) >= outboundTarget,

            progress: s =>
                `${Math.min(
                    outboundTarget,
                    outboundLoaded(s)
                )}/${outboundTarget}`,
        },

        {
            id: 'park',
            title: '08 — Clock Out',

            requires: [
                'ppe',
                'inspect',
                'lpg',
                'dock-prep',
                'unload',
                'putaway',
                'load',
            ],

            detail:
                'Park in a marked bay, lower forks, select neutral, set the brake, shut down and dismount.',

            check: s => {

                const t = s.playerTruck;

                const p = t.body.translation();

                const inBay = L.parking.some(
                    b => Math.hypot(
                        p.x - b.position[0],
                        p.z - b.position[2]
                    ) < 1.8
                );

                return (
                    t.odometer >= 30 &&
                    inBay &&
                    Math.abs(t.speed) < .1 &&
                    t.forkHeight <
                        t.minForkHeight + .03 &&
                    t.direction === 'N' &&
                    t.parkingBrake &&
                    t.key === 'off' &&
                    s.operator.state === 'foot'
                );
            },
        },
    ];
}

export { PALLET };
