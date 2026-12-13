
/* =========================================================
   WAREHOUSE JOBZ SIMULATOR
   Department Registry
   src/departments/registry.js
   ========================================================= */

export const APP_NAME = 'Warehouse Jobz Simulator';

export const REGISTRY_VERSION = 'wj-departments-v1';

export const DIFFICULTIES = Object.freeze({
    beginner: {
        id: 'beginner',
        name: 'New Hire',
        multiplier: 1,
        hints: true
    },

    intermediate: {
        id: 'intermediate',
        name: 'Experienced',
        multiplier: 1.25,
        hints: false
    },

    advanced: {
        id: 'advanced',
        name: 'Warehouse Pro',
        multiplier: 1.5,
        hints: false
    },

    expert: {
        id: 'expert',
        name: 'Warehouse Legend',
        multiplier: 2,
        hints: false
    }
});

export const DEPARTMENTS = Object.freeze([

    {
        id: 'forklift',
        name: 'Forklift Operations',
        shortName: 'Forklift',
        icon: '🚜',
        color: '#facc15',
        available: true,
        category: 'Equipment',
        description:
            'Operate forklifts, transport pallets and complete safe warehouse shifts.',

        skills: [
            'Equipment operation',
            'Safety awareness',
            'Pallet handling',
            'Dock operations'
        ],

        scoring: {
            accuracy: 25,
            safety: 50,
            productivity: 10,
            procedure: 15
        },

        missions: [
            {
                id: 'full-shift',
                name: 'Zero Incident Shift',
                description:
                    'Complete a full forklift shift without safety violations.',
                difficulty: 'beginner',
                available: true,
                mode: 'shift'
            },

            {
                id: 'free-drive',
                name: 'Free Drive',
                description:
                    'Practice forklift controls without competitive pressure.',
                difficulty: 'beginner',
                available: true,
                mode: 'free'
            }
        ]
    },

    {
        id: 'picking',
        name: 'Order Picking',
        shortName: 'Picking',
        icon: '📦',
        color: '#38bdf8',
        available: true,
        category: 'Operations',

        description:
            'Use an RF scanner to locate products, verify inventory and fulfill orders.',

        skills: [
            'RF scanning',
            'Location verification',
            'SKU identification',
            'Quantity accuracy',
            'Order fulfillment'
        ],

        scoring: {
            accuracy: 50,
            safety: 15,
            productivity: 25,
            procedure: 10
        },

        missions: [
            {
                id: 'picking-training',
                name: 'First Day on the Floor',
                description:
                    'Learn location scanning and quantity verification.',
                difficulty: 'beginner',
                orders: 5,
                targetSeconds: 180,
                ranked: false,
                available: true
            },

            {
                id: 'perfect-pick',
                name: 'Perfect Pick Challenge',
                description:
                    'Complete ten pick lines with zero errors.',
                difficulty: 'intermediate',
                orders: 10,
                targetSeconds: 240,
                ranked: true,
                available: true
            },

            {
                id: 'peak-season',
                name: 'Peak Season Madness',
                description:
                    'Complete twenty pick lines under simulated peak-season pressure.',
                difficulty: 'advanced',
                orders: 20,
                targetSeconds: 480,
                ranked: true,
                available: true
            },

            {
                id: 'picking-championship',
                name: 'Picking Championship',
                description:
                    'Complete fifty pick lines with maximum accuracy.',
                difficulty: 'expert',
                orders: 50,
                targetSeconds: 1200,
                ranked: true,
                available: true
            }
        ]
    },

    {
        id: 'inbound',
        name: 'Inbound Receiving',
        shortName: 'Inbound',
        icon: '📥',
        color: '#22c55e',
        available: false,
        category: 'Operations',

        description:
            'Receive freight, verify LPNs and resolve receiving discrepancies.',

        skills: [
            'Receiving',
            'Freight inspection',
            'LPN verification'
        ],

        scoring: {
            accuracy: 40,
            safety: 20,
            productivity: 15,
            procedure: 25
        },

        missions: []
    },

    {
        id: 'packing',
        name: 'Packing',
        shortName: 'Packing',
        icon: '📫',
        color: '#fb923c',
        available: false,
        category: 'Operations',

        description:
            'Pack orders accurately and select appropriate shipping materials.',

        skills: [
            'Order verification',
            'Packaging',
            'Shipping labels'
        ],

        scoring: {
            accuracy: 45,
            safety: 15,
            productivity: 25,
            procedure: 15
        },

        missions: []
    },

    {
        id: 'inventory',
        name: 'Inventory Control',
        shortName: 'Inventory',
        icon: '📋',
        color: '#a78bfa',
        available: false,
        category: 'Accuracy',

        description:
            'Perform cycle counts and investigate inventory discrepancies.',

        skills: [
            'Cycle counting',
            'Inventory reconciliation',
            'Location audits'
        ],

        scoring: {
            accuracy: 60,
            safety: 10,
            productivity: 10,
            procedure: 20
        },

        missions: []
    },

    {
        id: 'outbound',
        name: 'Outbound Shipping',
        shortName: 'Outbound',
        icon: '🚚',
        color: '#60a5fa',
        available: false,
        category: 'Operations',

        description:
            'Stage orders, verify shipments and meet dispatch deadlines.',

        skills: [
            'Shipment verification',
            'Staging',
            'Trailer loading'
        ],

        scoring: {
            accuracy: 40,
            safety: 25,
            productivity: 20,
            procedure: 15
        },

        missions: []
    },

    {
        id: 'quality',
        name: 'Quality Assurance',
        shortName: 'Quality',
        icon: '🛡️',
        color: '#34d399',
        available: false,
        category: 'Accuracy',

        description:
            'Identify damaged products, incorrect labels and quality defects.',

        skills: [
            'Defect detection',
            'Quality inspection',
            'Compliance awareness'
        ],

        scoring: {
            accuracy: 65,
            safety: 10,
            productivity: 10,
            procedure: 15
        },

        missions: []
    },

    {
        id: 'dock',
        name: 'Dock & Yard Management',
        shortName: 'Dock & Yard',
        icon: '🏭',
        color: '#f472b6',
        available: false,
        category: 'Logistics',

        description:
            'Manage trailer arrivals, dock assignments and yard congestion.',

        skills: [
            'Dock scheduling',
            'Trailer assignments',
            'Yard coordination'
        ],

        scoring: {
            accuracy: 30,
            safety: 30,
            productivity: 20,
            procedure: 20
        },

        missions: []
    },

    {
        id: 'management',
        name: 'Warehouse Management',
        shortName: 'Management',
        icon: '📊',
        color: '#f87171',
        available: false,
        category: 'Leadership',

        description:
            'Manage labor, inventory flow, operational disruptions and deadlines.',

        skills: [
            'Labor planning',
            'Decision making',
            'Operational management'
        ],

        scoring: {
            accuracy: 30,
            safety: 25,
            productivity: 25,
            procedure: 20
        },

        missions: []
    }
]);

export function getDepartments() {
    return DEPARTMENTS;
}

export function getDepartment(id) {
    return DEPARTMENTS.find(
        department => department.id === id
    ) || null;
}

export function getAvailableDepartments() {
    return DEPARTMENTS.filter(
        department => department.available
    );
}

export function getMissions(departmentId) {
    return getDepartment(departmentId)?.missions || [];
}

export function getMission(departmentId, missionId) {
    return getMissions(departmentId).find(
        mission => mission.id === missionId
    ) || null;
}

export function getDifficulty(id) {
    return DIFFICULTIES[id] ||
        DIFFICULTIES.beginner;
}

export function isDepartmentAvailable(id) {
    return Boolean(
        getDepartment(id)?.available
    );
}

export function getRegistryStats() {
    return {
        departments: DEPARTMENTS.length,

        available: DEPARTMENTS.filter(
            department => department.available
        ).length,

        missions: DEPARTMENTS.reduce(
            (total, department) =>
                total + department.missions.length,
            0
        )
    };
}

export default DEPARTMENTS;
