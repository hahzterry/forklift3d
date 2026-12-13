
import { DEG, dist2d } from './math.js';
import { deratedCapacityKg } from './specs.js';

/* =========================================================
   WAREHOUSE JOBZ FORKLIFT
   Competitive Safety & Performance Engine
   ========================================================= */

export const SCORING_VERSION = 'wj-competitive-v1';

export const COMPETITIVE_CONFIG = Object.freeze({
    MAX_SCORE: 10000,
    SAFETY_POINTS: 5000,
    OBJECTIVE_POINTS: 3000,
    EFFICIENCY_POINTS: 1000,
    PERFECT_BONUS: 1000,

    REQUIRED_TASKS: 8,
    MIN_RANKED_SAFETY: 80,

    TARGET_SECONDS: 1800,
    MAX_RANKED_SECONDS: 86400,

    RULE_COOLDOWN: 6,
    REPEAT_PENALTY: 0.25,
    MAX_REPEAT_MULTIPLIER: 2
});

export const RANKS = Object.freeze([
    { name: 'Forklift Legend', min: 9500 },
    { name: 'Warehouse GOAT', min: 9000 },
    { name: 'Dock Boss', min: 8000 },
    { name: 'Elite Operator', min: 7000 },
    { name: 'Skilled Operator', min: 6000 },
    { name: 'Pallet Rookie', min: 4000 },
    { name: 'New Hire', min: 0 }
]);

export const RULES = Object.freeze({

    NO_INSPECTION: {
        label: 'Operated before pre-shift inspection',
        points: 10,
        severity: 'major',
        ref: '1910.178(q)(7)'
    },

    NO_SEATBELT_TRAVEL: {
        label: 'Travelled without a seatbelt',
        points: 10,
        severity: 'critical',
        ref: 'ANSI B56.1 / manufacturer manual'
    },

    SPEEDING: {
        label: 'Exceeded the posted speed limit',
        points: 5,
        severity: 'major',
        ref: '1910.178(n)(8)'
    },

    NO_HORN: {
        label: 'Failed to sound horn at intersection',
        points: 4,
        severity: 'minor',
        ref: '1910.178(n)(4)'
    },

    RAISED_LOAD_TRAVEL: {
        label: 'Travelled with raised forks or load',
        points: 6,
        severity: 'major',
        ref: '1910.178(n)(8), (o)(1)'
    },

    NOT_TILTED_BACK: {
        label: 'Travelled loaded without proper mast tilt',
        points: 3,
        severity: 'minor',
        ref: 'ANSI B56.1 5.3'
    },

    TURN_RAISED_LOAD: {
        label: 'Turned with a raised load',
        points: 8,
        severity: 'major',
        ref: '1910.178(n)(15)'
    },

    TILT_FWD_RAISED: {
        label: 'Tilted forward with raised load',
        points: 8,
        severity: 'major',
        ref: '1910.178(o)(5)'
    },

    OVERLOAD: {
        label: 'Exceeded rated lifting capacity',
        points: 15,
        severity: 'critical',
        ref: '1910.178(o)(2)'
    },

    DIRECTION_CHANGE_AT_SPEED: {
        label: 'Changed direction while moving',
        points: 4,
        severity: 'minor',
        ref: 'Manufacturer manual'
    },

    FORKS_DRAGGING: {
        label: 'Dragged forks on the floor',
        points: 3,
        severity: 'minor',
        ref: 'Manufacturer manual'
    },

    COLLISION_RACK: {
        label: 'Struck warehouse racking',
        points: 10,
        severity: 'major',
        ref: '1910.176(b) / ANSI MH16.1'
    },

    COLLISION_WALL: {
        label: 'Struck building, door or trailer',
        points: 8,
        severity: 'major',
        ref: '1910.178(n)(6)'
    },

    COLLISION_TRUCK: {
        label: 'Collided with another forklift',
        points: 10,
        severity: 'major',
        ref: '1910.178(n)(1)'
    },

    PEDESTRIAN_PROXIMITY: {
        label: 'Unsafe pedestrian proximity',
        points: 10,
        severity: 'critical',
        ref: '1910.178(m)(1)'
    },

    DROPPED_LOAD: {
        label: 'Dropped or spilled a load',
        points: 12,
        severity: 'major',
        ref: '1910.178(o)(1)'
    },

    TIPOVER: {
        label: 'Forklift tipped over',
        points: 60,
        severity: 'critical',
        ref: '1910.178(l)(3)(i)(K)'
    },

    TIPOVER_NO_BELT: {
        label: 'Tip-over without seatbelt',
        points: 40,
        severity: 'critical',
        ref: 'NIOSH Alert 2001-109'
    },

    DISMOUNT_RUNNING: {
        label: 'Left running forklift unattended',
        points: 8,
        severity: 'major',
        ref: '1910.178(m)(5)(i)-(ii)'
    },

    DISMOUNT_FORKS_RAISED: {
        label: 'Left forklift with raised forks',
        points: 6,
        severity: 'major',
        ref: '1910.178(m)(5)(i)'
    },

    DISMOUNT_NO_BRAKE: {
        label: 'Failed to set parking brake',
        points: 6,
        severity: 'major',
        ref: '1910.178(m)(5)(i)'
    },

    DISMOUNT_IN_GEAR: {
        label: 'Left forklift in gear',
        points: 5,
        severity: 'major',
        ref: '1910.178(m)(5)(i)'
    },

    DISMOUNT_MOVING: {
        label: 'Dismounted a moving forklift',
        points: 15,
        severity: 'critical',
        ref: 'Manufacturer manual'
    },

    TRAILER_NOT_RESTRAINED: {
        label: 'Entered unsecured trailer',
        points: 12,
        severity: 'critical',
        ref: '1910.178(k)(1), (m)(7)'
    },

    LEVELER_NOT_DEPLOYED: {
        label: 'Entered trailer without dock leveler',
        points: 8,
        severity: 'critical',
        ref: '1910.178(m)(7)'
    },

    TRAILER_DOOR_CLOSED_HIT: {
        label: 'Struck closed dock door',
        points: 8,
        severity: 'major',
        ref: '1910.178(n)(6)'
    },

    PPE_GLOVES: {
        label: 'Handled LPG without gloves',
        points: 4,
        severity: 'major',
        ref: 'NFPA 58 / PERC'
    },

    PPE_EYES: {
        label: 'Changed LPG without eye protection',
        points: 4,
        severity: 'major',
        ref: 'NFPA 58 / PERC'
    },

    LPG_DISCONNECT_UNDER_PRESSURE: {
        label: 'Disconnected pressurized fuel hose',
        points: 10,
        severity: 'critical',
        ref: 'NFPA 58 11.13'
    },

    LPG_ENGINE_RUNNING: {
        label: 'Serviced fuel connection with engine running',
        points: 10,
        severity: 'critical',
        ref: '1910.178(f)(1)'
    },

    LPG_MOVED_VALVE_OPEN: {
        label: 'Moved cylinder with open valve',
        points: 6,
        severity: 'major',
        ref: 'NFPA 58'
    },

    LPG_VALVE_OPEN_DISCONNECTED: {
        label: 'Opened disconnected cylinder valve',
        points: 4,
        severity: 'critical',
        ref: 'NFPA 58'
    },

    LPG_PIN_NOT_ALIGNED: {
        label: 'Cylinder locating pin misaligned',
        points: 6,
        severity: 'major',
        ref: 'NFPA 58 11.13.3'
    },

    LPG_STRAP_OPEN: {
        label: 'Drove with unsecured LPG cylinder',
        points: 8,
        severity: 'critical',
        ref: 'NFPA 58 11.13.3'
    },

    LPG_NO_LEAK_CHECK: {
        label: 'Started without LPG leak check',
        points: 3,
        severity: 'major',
        ref: 'PERC'
    },

    LPG_STORED_VALVE_OPEN: {
        label: 'Stored cylinder with open valve',
        points: 4,
        severity: 'major',
        ref: 'NFPA 58 8.3'
    },

    LPG_PARTIAL_IN_FULL: {
        label: 'Returned partial cylinder to full rack',
        points: 2,
        severity: 'minor',
        ref: 'Site rule'
    },

    PASSENGER: {
        label: 'Carried unauthorized passenger',
        points: 15,
        severity: 'critical',
        ref: '1910.178(m)(3)'
    }
});

const clamp = (value, min, max) =>
    Math.min(max, Math.max(min, value));

const round = (value, digits = 0) => {
    const factor = 10 ** digits;
    return Math.round(value * factor) / factor;
};

export function getCompetitiveRank(score) {
    return RANKS.find(
        rank => score >= rank.min
    )?.name || 'New Hire';
}

export function getPerformanceGrade(score) {
    if (score >= 9800) return 'S+';
    if (score >= 9500) return 'S';
    if (score >= 9000) return 'A+';
    if (score >= 8500) return 'A';
    if (score >= 8000) return 'B+';
    if (score >= 7000) return 'B';
    if (score >= 6000) return 'C';
    if (score >= 4000) return 'D';

    return 'F';
}

/* =========================================================
   SAFETY ENGINE
   ========================================================= */

export class Safety {

    constructor(sim) {
        this.sim = sim;

        // Original simulation interfaces.
        this.violations = [];
        this.lastFlag = new Map();
        this.lastHorn = -1e9;
        this.hornZoneState = new Map();
        this.inTrailer = new Map();
        this.inspectionNeeded = true;

        // Competitive scoring.
        this.ruleCounts = new Map();
        this.criticalViolations = 0;
        this.majorViolations = 0;
        this.minorViolations = 0;
        this.totalPenalty = 0;

        this.startedAt = Number(sim.time) || 0;
        this.finishedAt = null;
        this.finalResult = null;

        this.metrics = {
            drivingSeconds: 0,
            loadedDrivingSeconds: 0,
            safeDrivingSeconds: 0,
            stationarySeconds: 0,
            distanceMeters: 0,
            maxSpeedKmh: 0,
            collisions: 0,
            rackCollisions: 0,
            truckCollisions: 0,
            pedestrianIncidents: 0,
            droppedLoads: 0,
            tipovers: 0,
            hornZoneEntries: 0,
            safeHornEntries: 0,
            trailerEntries: 0,
            safeTrailerEntries: 0
        };

        this.lastPosition = null;
        this.lastTruckId = null;
    }

    /* =====================================================
       VIOLATION MANAGEMENT
       ===================================================== */

    flag(code, data = {}) {
        const rule = RULES[code];

        if (!rule) return;
        if (this.finalResult) return;

        const now = Number(this.sim.time) || 0;

        const last =
            this.lastFlag.get(code) ?? -1e9;

        if (
            now - last <
            COMPETITIVE_CONFIG.RULE_COOLDOWN
        ) {
            return;
        }

        this.lastFlag.set(code, now);

        const count =
            (this.ruleCounts.get(code) || 0) + 1;

        this.ruleCounts.set(code, count);

        // Repeated mistakes receive larger deductions.
        const multiplier = Math.min(
            COMPETITIVE_CONFIG.MAX_REPEAT_MULTIPLIER,
            1 + (
                (count - 1) *
                COMPETITIVE_CONFIG.REPEAT_PENALTY
            )
        );

        const points = Math.round(
            rule.points * multiplier
        );

        const violation = {
            ...data,

            code,
            label: rule.label,
            points,
            basePoints: rule.points,
            severity: rule.severity,
            ref: rule.ref,
            occurrence: count,
            multiplier,
            t: round(now, 1)
        };

        this.violations.push(violation);
        this.totalPenalty += points;

        switch (rule.severity) {
            case 'critical':
                this.criticalViolations++;
                break;

            case 'major':
                this.majorViolations++;
                break;

            default:
                this.minorViolations++;
        }

        if (code.startsWith('COLLISION_')) {
            this.metrics.collisions++;
        }

        if (code === 'TRAILER_DOOR_CLOSED_HIT') {
            this.metrics.collisions++;
        }

        if (code === 'COLLISION_RACK') {
            this.metrics.rackCollisions++;
        }

        if (code === 'COLLISION_TRUCK') {
            this.metrics.truckCollisions++;
        }

        if (code === 'PEDESTRIAN_PROXIMITY') {
            this.metrics.pedestrianIncidents++;
        }

        if (code === 'DROPPED_LOAD') {
            this.metrics.droppedLoads++;
        }

        if (code === 'TIPOVER') {
            this.metrics.tipovers++;
        }

        // Preserve existing HUD and game event.
        this.sim.emit('violation', violation);

        if (rule.severity === 'critical') {
            this.sim.emit('critical-violation', {
                ...violation,
                rankedEligible: false
            });
        }

        this.sim.emit('score-update', {
            safetyScore: this.score,
            totalPenalty: this.totalPenalty,
            criticalViolations:
                this.criticalViolations
        });

        return violation;
    }

    /* =====================================================
       ORIGINAL SAFETY SCORE: 0–100
       ===================================================== */

    get score() {
        return clamp(
            100 - this.totalPenalty,
            0,
            100
        );
    }

    get elapsedSeconds() {
        const end =
            this.finishedAt ??
            Number(this.sim.time);

        return Math.max(
            0,
            end - this.startedAt
        );
    }

    get completedObjectives() {
        return this.sim.tasks?.done?.size || 0;
    }

    get shiftCompleted() {
        const tasks = this.sim.tasks;

        if (!tasks?.objectives?.length) {
            return false;
        }

        return (
            tasks.objectives.length ===
                COMPETITIVE_CONFIG.REQUIRED_TASKS &&

            tasks.objectives.every(
                objective => tasks.done.has(
                    objective.id
                )
            ) &&

            tasks.done.has('park')
        );
    }

    get rankedEligible() {
        return (
            this.shiftCompleted &&
            this.criticalViolations === 0 &&
            this.score >=
                COMPETITIVE_CONFIG.MIN_RANKED_SAFETY &&
            this.elapsedSeconds >= 1 &&
            this.elapsedSeconds <=
                COMPETITIVE_CONFIG.MAX_RANKED_SECONDS
        );
    }

    get disqualificationReasons() {
        const reasons = [];

        if (!this.shiftCompleted) {
            reasons.push('Shift incomplete');
        }

        if (this.criticalViolations > 0) {
            reasons.push(
                'Critical safety violation recorded'
            );
        }

        if (
            this.score <
            COMPETITIVE_CONFIG.MIN_RANKED_SAFETY
        ) {
            reasons.push(
                'Safety score below ranked minimum'
            );
        }

        if (
            this.elapsedSeconds < 1 ||
            this.elapsedSeconds >
                COMPETITIVE_CONFIG.MAX_RANKED_SECONDS
        ) {
            reasons.push('Invalid ranked duration');
        }

        return reasons;
    }

    /* =====================================================
       COMPETITIVE SCORE: 0–10,000
       ===================================================== */

    get scoreBreakdown() {
        const config = COMPETITIVE_CONFIG;

        const safetyPoints = Math.round(
            (this.score / 100) *
            config.SAFETY_POINTS
        );

        const objectiveRatio = clamp(
            this.completedObjectives /
                config.REQUIRED_TASKS,
            0,
            1
        );

        const objectivePoints = Math.round(
            objectiveRatio *
            config.OBJECTIVE_POINTS
        );

        let efficiencyPoints = 0;

        // Speed never overrides safety.
        // No efficiency reward for incomplete or
        // unsafe shifts.
        if (
            this.rankedEligible &&
            this.violations.length === 0
        ) {
            const timeRatio = clamp(
                config.TARGET_SECONDS /
                    Math.max(
                        1,
                        this.elapsedSeconds
                    ),
                0,
                1
            );

            efficiencyPoints = Math.round(
                timeRatio *
                config.EFFICIENCY_POINTS
            );
        }

        const perfectBonus = (
            this.rankedEligible &&
            this.violations.length === 0 &&
            this.score === 100
        )
            ? config.PERFECT_BONUS
            : 0;

        const total = clamp(
            safetyPoints +
            objectivePoints +
            efficiencyPoints +
            perfectBonus,
            0,
            config.MAX_SCORE
        );

        return {
            safetyPoints,
            objectivePoints,
            efficiencyPoints,
            perfectBonus,
            total,
            maximum: config.MAX_SCORE
        };
    }

    get competitiveScore() {
        return this.scoreBreakdown.total;
    }

    get rank() {
        return getCompetitiveRank(
            this.competitiveScore
        );
    }

    get grade() {
        return getPerformanceGrade(
            this.competitiveScore
        );
    }

    get xp() {
        if (!this.rankedEligible) return 0;

        let xp = Math.floor(
            this.competitiveScore / 10
        );

        if (this.violations.length === 0) {
            xp += 250;
        }

        return xp;
    }

    get medal() {
        if (!this.rankedEligible) return null;

        const score = this.competitiveScore;

        if (score >= 9800) return 'diamond';
        if (score >= 9500) return 'platinum';
        if (score >= 9000) return 'gold';
        if (score >= 8000) return 'silver';
        if (score >= 7000) return 'bronze';

        return null;
    }

    /* =====================================================
       ACHIEVEMENTS
       ===================================================== */

    get achievements() {
        const achievements = [];

        const add = (id, title, description) => {
            achievements.push({
                id,
                title,
                description
            });
        };

        if (!this.shiftCompleted) {
            return achievements;
        }

        add(
            'shift-complete',
            'Shift Complete',
            'Completed all eight shift objectives.'
        );

        if (!this.rankedEligible) {
            return achievements;
        }

        if (this.violations.length === 0) {
            add(
                'perfect-shift',
                'Perfect Shift',
                'Completed a shift without violations.'
            );
        }

        if (this.metrics.collisions === 0) {
            add(
                'collision-free',
                'Smooth Operator',
                'Completed a collision-free shift.'
            );
        }

        if (
            this.metrics.hornZoneEntries > 0 &&
            this.metrics.safeHornEntries ===
                this.metrics.hornZoneEntries
        ) {
            add(
                'horn-master',
                'Intersection Expert',
                'Used the horn at every recorded intersection.'
            );
        }

        if (
            this.metrics.trailerEntries > 0 &&
            this.metrics.safeTrailerEntries ===
                this.metrics.trailerEntries
        ) {
            add(
                'dock-master',
                'Dock Master',
                'Every trailer entry passed dock checks.'
            );
        }

        if (
            this.metrics.loadedDrivingSeconds > 0 &&
            this.metrics.droppedLoads === 0
        ) {
            add(
                'cargo-pro',
                'Cargo Pro',
                'Completed the shift without dropping cargo.'
            );
        }

        if (
            this.elapsedSeconds <=
                COMPETITIVE_CONFIG.TARGET_SECONDS &&
            this.violations.length === 0
        ) {
            add(
                'efficient-shift',
                'Efficiency Expert',
                'Completed a clean shift within the target time.'
            );
        }

        if (this.competitiveScore >= 9500) {
            add(
                'forklift-legend',
                'Forklift Legend',
                'Earned at least 9,500 competitive points.'
            );
        }

        return achievements;
    }

    /* =====================================================
       TELEMETRY
       ===================================================== */

    updateMetrics(dt, truck, position) {
        const step = clamp(
            Number(dt) || 0,
            0,
            0.25
        );

        const speed = Math.abs(truck.speed);
        const moving = speed > 0.35;

        if (truck.seated) {
            this.metrics.maxSpeedKmh = Math.max(
                this.metrics.maxSpeedKmh,
                speed * 3.6
            );

            if (moving) {
                this.metrics.drivingSeconds += step;

                if (truck.loadKg > 30) {
                    this.metrics.loadedDrivingSeconds +=
                        step;
                }

                if (
                    truck.seatbelt &&
                    this.score >= 95 &&
                    this.criticalViolations === 0
                ) {
                    this.metrics.safeDrivingSeconds +=
                        step;
                }
            } else {
                this.metrics.stationarySeconds += step;
            }
        }

        if (this.lastTruckId !== truck.id) {
            this.lastPosition = null;
            this.lastTruckId = truck.id;
        }

        if (this.lastPosition && truck.seated) {
            const distance = dist2d(
                this.lastPosition.x,
                this.lastPosition.z,
                position.x,
                position.z
            );

            // Ignore teleportation and reset jumps.
            if (
                Number.isFinite(distance) &&
                distance < 5
            ) {
                this.metrics.distanceMeters += distance;
            }
        }

        this.lastPosition = {
            x: position.x,
            z: position.z
        };
    }

    /* =====================================================
       CONTINUOUS SIMULATION CHECKS
       ===================================================== */

    check(dt) {
        if (this.finalResult) return;

        const sim = this.sim;
        const truck = sim.playerTruck;

        if (!truck) return;

        const speed = Math.abs(truck.speed);
        const moving = speed > 0.35;
        const pos = truck.body.translation();
        const L = sim.layout;

        if (truck.horn) {
            this.lastHorn = sim.time;
        }

        if (truck.seated && moving) {

            if (!truck.seatbelt) {
                this.flag('NO_SEATBELT_TRAVEL');
            }

            if (
                this.inspectionNeeded &&
                sim.tasks &&
                !sim.tasks.inspectionDone() &&
                truck.odometer > 3
            ) {
                this.flag('NO_INSPECTION');
                this.inspectionNeeded = false;
            }

            // Posted warehouse speed limits.
            let limit = 12;

            for (const zone of L.speedZones) {
                if (
                    pos.x >= zone.min[0] &&
                    pos.x <= zone.max[0] &&
                    pos.z >= zone.min[1] &&
                    pos.z <= zone.max[1]
                ) {
                    limit = Math.min(
                        limit,
                        zone.limitKmh
                    );
                }
            }

            if (speed * 3.6 > limit + 1) {
                this.flag('SPEEDING', {
                    kmh: round(speed * 3.6, 1),
                    limit
                });
            }

            const loaded = truck.loadKg > 30;

            if (
                truck.forkHeight > 0.32 &&
                speed > 0.7
            ) {
                this.flag('RAISED_LOAD_TRAVEL', {
                    height: round(
                        truck.forkHeight,
                        2
                    )
                });
            }

            if (
                loaded &&
                speed > 1 &&
                truck.tilt < DEG
            ) {
                this.flag('NOT_TILTED_BACK');
            }

            if (
                loaded &&
                truck.forkHeight > 1 &&
                Math.abs(truck.steerAngle) >
                    25 * DEG &&
                speed > 0.5
            ) {
                this.flag('TURN_RAISED_LOAD');
            }

            if (
                truck.forkHeight <=
                    truck.minForkHeight + 0.005 &&
                speed > 1.2
            ) {
                this.flag('FORKS_DRAGGING');
            }

            const mount = sim.lpg.mountOf(truck);

            if (
                mount &&
                mount.cylinderId &&
                !mount.strap
            ) {
                this.flag('LPG_STRAP_OPEN');
            }
        }

        // Raised load tilt.
        if (
            truck.loadKg > 30 &&
            truck.forkHeight > 1.5 &&
            truck.tilt < -DEG &&
            truck.controls.tilt < 0 &&
            !this._overRack(truck)
        ) {
            this.flag('TILT_FWD_RAISED');
        }

        // Rated load capacity.
        const capacity = Math.round(
            deratedCapacityKg(
                truck.spec,
                truck.forkHeight,
                truck.loadCentre ||
                    truck.spec.loadCentre
            )
        );

        if (
            truck.loadKg > capacity * 1.05 &&
            truck.forkHeight >
                truck.minForkHeight + 0.05
        ) {
            this.flag('OVERLOAD', {
                loadKg: Math.round(truck.loadKg),
                capacityKg: capacity
            });
        }

        // Intersection horn checks.
        for (const zone of L.hornZones) {
            const inside = dist2d(
                pos.x,
                pos.z,
                zone.center[0],
                zone.center[1]
            ) < zone.radius;

            const wasInside =
                this.hornZoneState.get(zone.id) ||
                false;

            if (
                inside &&
                !wasInside &&
                moving &&
                truck.seated
            ) {
                this.metrics.hornZoneEntries++;

                if (sim.time - this.lastHorn > 4) {
                    this.flag('NO_HORN', {
                        zone: zone.id
                    });
                } else {
                    this.metrics.safeHornEntries++;
                }
            }

            this.hornZoneState.set(
                zone.id,
                inside
            );
        }

        // Trailer entry checks.
        for (const trailer of sim.trailers.values()) {
            const inside = (
                pos.z < trailer.rearZ() + 0.4 &&
                pos.z > trailer.frontZ() &&
                Math.abs(
                    pos.x - trailer.def.x
                ) < 1.6
            );

            const wasInside =
                this.inTrailer.get(
                    trailer.def.id
                ) || false;

            if (inside && !wasInside) {
                const dock = sim.docks.get(
                    trailer.def.dock
                );

                if (dock) {
                    this.metrics.trailerEntries++;

                    if (!dock.restraint) {
                        this.flag(
                            'TRAILER_NOT_RESTRAINED',
                            {
                                trailer:
                                    trailer.def.id
                            }
                        );
                    }

                    if (!dock.leveler) {
                        this.flag(
                            'LEVELER_NOT_DEPLOYED',
                            {
                                trailer:
                                    trailer.def.id
                            }
                        );
                    }

                    if (
                        dock.restraint &&
                        dock.leveler &&
                        dock.doorOpen
                    ) {
                        this.metrics.safeTrailerEntries++;
                    }

                    sim.onTrailerEntry(
                        trailer,
                        dock
                    );
                }
            }

            this.inTrailer.set(
                trailer.def.id,
                inside
            );
        }

        // Pedestrian proximity.
        for (const pedestrian of sim.pedestrians) {
            const distance = dist2d(
                pos.x,
                pos.z,
                pedestrian.x,
                pedestrian.z
            );

            if (distance < 1.6 && moving) {
                this.flag(
                    'PEDESTRIAN_PROXIMITY',
                    {
                        distance: round(distance, 1)
                    }
                );
            }
        }

        // Unattended running forklift.
        const operator = sim.operator;

        if (
            operator.state === 'foot' &&
            truck.engine === 'running'
        ) {
            const distance = dist2d(
                operator.position.x,
                operator.position.z,
                pos.x,
                pos.z
            );

            if (distance > 7.6) {
                this.flag('DISMOUNT_RUNNING', {
                    distance: Math.round(distance)
                });
            }
        }

        this.updateMetrics(dt, truck, pos);
    }

    /* =====================================================
       ORIGINAL EVENT HOOKS
       ===================================================== */

    _overRack(truck) {
        const tip = truck.forkTipWorld();
        const layout = this.sim.layout;

        for (const row of layout.rows) {
            if (
                tip.z > row.zMin - 0.2 &&
                tip.z < row.zMax + 0.2 &&
                tip.x > layout.rackX0 &&
                tip.x < layout.rackX1
            ) {
                return true;
            }
        }

        return false;
    }

    onDismount(truck) {
        if (Math.abs(truck.speed) > 0.3) {
            this.flag('DISMOUNT_MOVING');
        }

        if (
            truck.forkHeight >
            truck.minForkHeight + 0.08
        ) {
            this.flag('DISMOUNT_FORKS_RAISED');
        }

        if (!truck.parkingBrake) {
            this.flag('DISMOUNT_NO_BRAKE');
        }

        if (truck.direction !== 'N') {
            this.flag('DISMOUNT_IN_GEAR');
        }
    }

    onEngineStart(truck) {
        const mount =
            this.sim.lpg.mountOf(truck);

        if (!mount) return;

        if (!mount.pinAligned) {
            this.flag('LPG_PIN_NOT_ALIGNED');
        }

        if (!mount.leakChecked) {
            this.flag('LPG_NO_LEAK_CHECK');
        }
    }

    onCollision(truck, otherTag, force) {
        if (!truck.seated) return;
        if (truck.autonomous) return;

        if (typeof otherTag !== 'string') {
            return;
        }

        const impact = Number.isFinite(force)
            ? Math.round(force)
            : 0;

        if (otherTag.startsWith('rack')) {
            this.flag('COLLISION_RACK', {
                force: impact
            });
        }

        else if (otherTag === 'door') {
            this.flag('TRAILER_DOOR_CLOSED_HIT', {
                force: impact
            });
        }

        else if (
            otherTag === 'wall' ||
            otherTag === 'office' ||
            otherTag.startsWith('trailer') ||
            otherTag === 'cage'
        ) {
            this.flag('COLLISION_WALL', {
                what: otherTag,
                force: impact
            });
        }

        else if ([
            'counterweight',
            'frame',
            'guard',
            'mast',
            'carriage',
            'backrest',
            'fork'
        ].includes(otherTag)) {
            this.flag('COLLISION_TRUCK', {
                force: impact
            });
        }
    }

    /* =====================================================
       COMPETITIVE RESULTS
       ===================================================== */

    getCompetitiveResult() {
        if (this.finalResult) {
            return structuredClone(
                this.finalResult
            );
        }

        return {
            scoringVersion: SCORING_VERSION,

            safetyScore: this.score,
            competitiveScore: this.competitiveScore,

            maxScore:
                COMPETITIVE_CONFIG.MAX_SCORE,

            xp: this.xp,
            rank: this.rank,
            grade: this.grade,
            medal: this.medal,

            completed: this.completedObjectives,
            shiftCompleted: this.shiftCompleted,

            elapsedSeconds: round(
                this.elapsedSeconds,
                2
            ),

            rankedEligible: this.rankedEligible,

            disqualificationReasons:
                this.disqualificationReasons,

            verificationStatus: 'pending',

            totalViolations:
                this.violations.length,

            criticalViolations:
                this.criticalViolations,

            majorViolations:
                this.majorViolations,

            minorViolations:
                this.minorViolations,

            totalPenalty: this.totalPenalty,

            perfectShift: (
                this.rankedEligible &&
                this.violations.length === 0
            ),

            breakdown: this.scoreBreakdown,

            achievements: this.achievements,

            metrics: Object.fromEntries(
                Object.entries(this.metrics).map(
                    ([key, value]) => [
                        key,
                        round(value, 2)
                    ]
                )
            ),

            ruleCounts: Object.fromEntries(
                this.ruleCounts
            )
        };
    }

    finalize() {
        if (this.finalResult) {
            return structuredClone(
                this.finalResult
            );
        }

        if (!this.shiftCompleted) {
            return this.getCompetitiveResult();
        }

        this.finishedAt = Number(
            this.sim.time
        );

        this.finalResult =
            this.getCompetitiveResult();

        this.sim.emit('competitive-result', {
            ...structuredClone(
                this.finalResult
            )
        });

        return structuredClone(
            this.finalResult
        );
    }

    /* =====================================================
       SUPABASE LEADERBOARD PAYLOAD
       ===================================================== */

    getLeaderboardPayload(
        certificate,
        mode = 'shift'
    ) {
        const result = this.finalize();

        if (mode !== 'shift') {
            throw new Error(
                'Only ranked shifts can be submitted.'
            );
        }

        if (!result.rankedEligible) {
            throw new Error(
                result.disqualificationReasons
                    .join('. ') ||
                'Shift is not eligible for rankings.'
            );
        }

        if (
            !certificate ||
            typeof certificate.hash !== 'string'
        ) {
            throw new Error(
                'A signed replay record is required.'
            );
        }

        return {
            // Existing submit-score contract.
            score: result.safetyScore,
            xp: result.xp,
            elapsedSeconds:
                result.elapsedSeconds,

            completed: result.completed,

            violations:
                result.totalViolations,

            mode: 'shift',
            version: 'wj-shift-v2',
            certificate,

            // New competitive fields.
            scoringVersion: SCORING_VERSION,

            competitiveScore:
                result.competitiveScore,

            criticalViolations:
                result.criticalViolations,

            majorViolations:
                result.majorViolations,

            minorViolations:
                result.minorViolations,

            rank: result.rank,
            grade: result.grade,
            medal: result.medal,

            perfectShift:
                result.perfectShift,

            breakdown: result.breakdown,
            achievements: result.achievements,
            metrics: result.metrics,

            verificationStatus: 'pending'
        };
    }

    /* =====================================================
       HUD / GAME / REPLAY COMPATIBILITY
       ===================================================== */

    snapshot() {
        const result =
            this.getCompetitiveResult();

        return {
            // Original fields retained.
            score: this.score,

            violations:
                this.violations.slice(-50),

            total: this.violations.length,

            // Competitive fields.
            competitiveScore:
                result.competitiveScore,

            xp: result.xp,
            rank: result.rank,
            grade: result.grade,
            medal: result.medal,

            criticalViolations:
                result.criticalViolations,

            majorViolations:
                result.majorViolations,

            minorViolations:
                result.minorViolations,

            rankedEligible:
                result.rankedEligible,

            perfectShift:
                result.perfectShift,

            elapsedSeconds:
                result.elapsedSeconds,

            completed: result.completed,

            breakdown: result.breakdown,

            achievements: result.achievements,

            metrics: result.metrics,

            scoringVersion: SCORING_VERSION,

            competitive: result
        };
    }
}
