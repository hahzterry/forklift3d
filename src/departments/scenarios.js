/* =========================================================
   WAREHOUSE JOBZ SIMULATOR
   Department Scenario Library
   src/departments/scenarios.js
   ========================================================= */

export const SCENARIO_VERSION = 'wj-operations-v1';

export const OPERATIONS = {

    inbound: {
        title: 'Receiving Rush',
        unit: 'receipts',

        scenarios: [
            {
                title: 'Purchase Order Verification',
                instruction: 'Compare the expected quantity with the delivered quantity.',
                generate: rng => {
                    const expected = 10 + Math.floor(rng() * 90);
                    const variance = [-3, 0, 0, 2][Math.floor(rng() * 4)];
                    const received = expected + variance;

                    return {
                        facts: {
                            'Purchase Order': `PO-${1000 + expected}`,
                            'Expected Units': expected,
                            'Received Units': received
                        },
                        options: [
                            'Receive without discrepancy',
                            'Document quantity discrepancy'
                        ],
                        correct: variance === 0 ? 0 : 1,
                        explanation: variance === 0
                            ? 'The delivered quantity matches the purchase order.'
                            : 'Quantity discrepancies must be documented.'
                    };
                }
            },
            {
                title: 'Freight Inspection',
                instruction: 'Determine the appropriate receiving action.',
                facts: {
                    'Pallet': 'LPN-10452',
                    'Condition': 'Crushed cartons',
                    'Seal': 'Intact'
                },
                options: [
                    'Receive as undamaged',
                    'Document damage and follow exception procedure',
                    'Send directly to picking'
                ],
                correct: 1,
                explanation: 'Damaged freight requires documentation and exception handling.'
            },
            {
                title: 'LPN Verification',
                instruction: 'Verify the incoming pallet identification.',
                facts: {
                    'Expected LPN': 'LPN-4821',
                    'Scanned LPN': 'LPN-4281'
                },
                options: [
                    'Confirm receipt',
                    'Investigate LPN mismatch',
                    'Create duplicate inventory'
                ],
                correct: 1,
                explanation: 'Mismatched identifiers must be investigated before receipt.'
            }
        ]
    },

    packing: {
        title: 'Pack Attack',
        unit: 'orders',

        scenarios: [
            {
                title: 'Carton Selection',
                instruction: 'Select the smallest suitable carton.',
                generate: rng => {
                    const size = [8, 14, 22][Math.floor(rng() * 3)];

                    return {
                        facts: {
                            'Required Internal Space': `${size} inches`,
                            'Small Carton': '10 inches',
                            'Medium Carton': '18 inches',
                            'Large Carton': '26 inches'
                        },
                        options: [
                            'Small carton',
                            'Medium carton',
                            'Large carton'
                        ],
                        correct: size <= 10 ? 0 : size <= 18 ? 1 : 2,
                        explanation: 'Choose a carton that accommodates the product and required protection.'
                    };
                }
            },
            {
                title: 'Fragile Product',
                instruction: 'Choose the appropriate packing procedure.',
                facts: {
                    'Product': 'Glassware',
                    'Handling': 'Fragile',
                    'Quantity': 4
                },
                options: [
                    'Pack without protection',
                    'Use approved protective packaging',
                    'Place loose items in oversized carton'
                ],
                correct: 1,
                explanation: 'Fragile items require appropriate protective packaging.'
            },
            {
                title: 'Shipping Label Verification',
                instruction: 'Verify the label before sealing the carton.',
                facts: {
                    'Order': 'ORD-5041',
                    'Label Order': 'ORD-5014'
                },
                options: [
                    'Apply label',
                    'Stop and obtain correct label',
                    'Ship without label'
                ],
                correct: 1,
                explanation: 'Incorrect shipping labels can cause misdeliveries.'
            }
        ]
    },

    inventory: {
        title: 'Count It',
        unit: 'locations',

        scenarios: [
            {
                title: 'Cycle Count',
                instruction: 'Calculate the inventory variance: physical minus system.',
                generate: rng => {
                    const system = 20 + Math.floor(rng() * 100);
                    const variance = Math.floor(rng() * 11) - 5;
                    const physical = system + variance;

                    return {
                        facts: {
                            'Location': 'A-04-02',
                            'System Quantity': system,
                            'Physical Quantity': physical
                        },
                        options: [
                            String(variance - 1),
                            String(variance),
                            String(variance + 1)
                        ],
                        correct: 1,
                        explanation: `The inventory variance is ${variance}.`
                    };
                }
            },
            {
                title: 'Inventory Discrepancy',
                instruction: 'Select the appropriate investigation procedure.',
                facts: {
                    'System Quantity': 50,
                    'Physical Quantity': 46,
                    'Open Transactions': 'Yes'
                },
                options: [
                    'Immediately delete four units',
                    'Review transactions and recount',
                    'Ignore the discrepancy'
                ],
                correct: 1,
                explanation: 'Investigate transactions and confirm the count before authorized adjustments.'
            },
            {
                title: 'Location Audit',
                instruction: 'Resolve the incorrect inventory location.',
                facts: {
                    'Expected SKU': 'SKU-1040',
                    'Observed SKU': 'SKU-1041'
                },
                options: [
                    'Confirm location',
                    'Document mismatch and investigate',
                    'Change SKU without authorization'
                ],
                correct: 1,
                explanation: 'Unexpected inventory requires investigation.'
            }
        ]
    },

    outbound: {
        title: 'Ship It',
        unit: 'shipments',

        scenarios: [
            {
                title: 'Dispatch Priority',
                instruction: 'Choose the earliest eligible shipment.',
                generate: rng => {
                    const hour = 10 + Math.floor(rng() * 5);

                    return {
                        facts: {
                            'Shipment A': `${hour + 2}:00`,
                            'Shipment B': `${hour}:00`,
                            'Shipment C': `${hour + 1}:00`,
                            'Status': 'All ready for dispatch'
                        },
                        options: [
                            'Shipment A',
                            'Shipment B',
                            'Shipment C'
                        ],
                        correct: 1,
                        explanation: 'Prioritize the earliest eligible dispatch deadline.'
                    };
                }
            },
            {
                title: 'Shipment Verification',
                instruction: 'Verify the pallet destination.',
                facts: {
                    'Shipment Destination': 'Atlanta',
                    'Pallet Destination': 'Dallas'
                },
                options: [
                    'Load pallet',
                    'Hold pallet and investigate',
                    'Remove destination label'
                ],
                correct: 1,
                explanation: 'Destination mismatches must be resolved before loading.'
            },
            {
                title: 'Trailer Readiness',
                instruction: 'Determine whether loading can begin.',
                facts: {
                    'Trailer Assignment': 'Confirmed',
                    'Restraint Status': 'Not confirmed',
                    'Loading Authorization': 'Pending'
                },
                options: [
                    'Begin loading',
                    'Wait for required safety authorization',
                    'Load only lightweight freight'
                ],
                correct: 1,
                explanation: 'Loading must wait until required safety checks are complete.'
            }
        ]
    },

    quality: {
        title: 'Spot the Defect',
        unit: 'inspections',

        scenarios: [
            {
                title: 'Product Inspection',
                instruction: 'Determine whether the product passes inspection.',
                generate: rng => {
                    const defective = rng() > 0.5;

                    return {
                        facts: {
                            'Packaging': defective ? 'Broken seal' : 'Intact',
                            'Product Label': 'Correct',
                            'Inspection Standard': 'Seal must be intact'
                        },
                        options: [
                            'Pass inspection',
                            'Hold for quality review'
                        ],
                        correct: defective ? 1 : 0,
                        explanation: defective
                            ? 'The broken seal fails the inspection standard.'
                            : 'The observed condition meets the stated standard.'
                    };
                }
            },
            {
                title: 'Expiration Verification',
                instruction: 'Evaluate product eligibility.',
                facts: {
                    'Remaining Shelf Life': '15 days',
                    'Required Shelf Life': '30 days'
                },
                options: [
                    'Approve shipment',
                    'Hold for quality review',
                    'Replace expiration label'
                ],
                correct: 1,
                explanation: 'The product does not meet the stated shelf-life requirement.'
            },
            {
                title: 'Label Compliance',
                instruction: 'Inspect product identification.',
                facts: {
                    'Product': 'SKU-2200',
                    'Label': 'SKU-2201'
                },
                options: [
                    'Approve product',
                    'Document labeling defect',
                    'Ignore label mismatch'
                ],
                correct: 1,
                explanation: 'Incorrect product identification requires exception handling.'
            }
        ]
    },

    dock: {
        title: 'Dock Boss',
        unit: 'trailers',

        scenarios: [
            {
                title: 'Dock Assignment',
                instruction: 'Assign an available compatible inbound door.',
                generate: rng => {
                    const available = Math.floor(rng() * 3);

                    return {
                        facts: {
                            'Trailer Type': 'Inbound',
                            'Door 01': available === 0 ? 'Available' : 'Occupied',
                            'Door 02': available === 1 ? 'Available' : 'Occupied',
                            'Door 03': available === 2 ? 'Available' : 'Occupied'
                        },
                        options: [
                            'Door 01',
                            'Door 02',
                            'Door 03'
                        ],
                        correct: available,
                        explanation: 'Assign an available door that meets the trailer requirements.'
                    };
                }
            },
            {
                title: 'Appointment Priority',
                instruction: 'Select the next eligible trailer.',
                facts: {
                    'Trailer A': 'Appointment 09:00',
                    'Trailer B': 'Appointment 11:00',
                    'Trailer C': 'Appointment 13:00',
                    'Status': 'All checked in and eligible'
                },
                options: [
                    'Trailer A',
                    'Trailer B',
                    'Trailer C'
                ],
                correct: 0,
                explanation: 'Follow the stated appointment priority.'
            },
            {
                title: 'Yard Congestion',
                instruction: 'Respond to a blocked traffic lane.',
                facts: {
                    'Traffic Lane': 'Blocked',
                    'Incoming Trailer': 'Waiting',
                    'Alternate Staging': 'Available'
                },
                options: [
                    'Direct trailer through blocked lane',
                    'Coordinate approved alternate staging',
                    'Allow uncontrolled parking'
                ],
                correct: 1,
                explanation: 'Maintain safe traffic flow using approved staging procedures.'
            }
        ]
    },

    management: {
        title: 'Warehouse Tycoon',
        unit: 'decisions',

        scenarios: [
            {
                title: 'Labor Planning',
                instruction: 'Identify the department with the largest staffing shortage.',
                generate: rng => {
                    const shortage = Math.floor(rng() * 3);

                    const staffing = [
                        shortage === 0 ? 4 : 10,
                        shortage === 1 ? 4 : 10,
                        shortage === 2 ? 4 : 10
                    ];

                    return {
                        facts: {
                            'Required Per Department': 10,
                            'Picking Associates': staffing[0],
                            'Packing Associates': staffing[1],
                            'Shipping Associates': staffing[2]
                        },
                        options: [
                            'Picking',
                            'Packing',
                            'Shipping'
                        ],
                        correct: shortage,
                        explanation: 'The selected department has the largest staffing shortage.'
                    };
                }
            },
            {
                title: 'Productivity Bottleneck',
                instruction: 'Identify the primary processing bottleneck.',
                facts: {
                    'Picking Capacity': '400 orders/hour',
                    'Packing Capacity': '150 orders/hour',
                    'Shipping Capacity': '350 orders/hour'
                },
                options: [
                    'Picking',
                    'Packing',
                    'Shipping'
                ],
                correct: 1,
                explanation: 'Packing has the lowest processing capacity.'
            },
            {
                title: 'Equipment Downtime',
                instruction: 'Choose the appropriate management response.',
                facts: {
                    'Equipment': 'Reported unsafe',
                    'Backlog': 'Increasing',
                    'Alternative Equipment': 'Available'
                },
                options: [
                    'Continue using unsafe equipment',
                    'Remove equipment from service and coordinate alternatives',
                    'Ignore the report'
                ],
                correct: 1,
                explanation: 'Safety requirements take priority over productivity.'
            }
        ]
    }
};

export default OPERATIONS;