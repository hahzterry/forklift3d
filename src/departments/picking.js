
/* =========================================================
   WAREHOUSE JOBZ SIMULATOR
   Order Picking Department
   src/departments/picking.js
   ========================================================= */

import Scanner from '../systems/scanner.js';
import { freshRunSeed, selectDeck, readPracticeHistory, rememberPracticeTask } from './question-deck.js';

import {
    getMission,
    getDifficulty
} from './registry.js';

export const PICKING_VERSION = 'wj-picking-v1';
export const PICKING_CATALOG_VERSION = 'wj-picking-catalog-v2';

const clamp = (value, min, max) =>
    Math.max(min, Math.min(max, value));

export const PRODUCTS = [
    'Wireless Headphones',
    'USB-C Charging Cable',
    'Bluetooth Speaker',
    'Phone Case',
    'Portable Charger',
    'Gaming Controller',
    'LED Desk Lamp',
    'Water Bottle',
    'Laptop Stand',
    'Wireless Mouse',
    'Keyboard',
    'Smart Watch',
    'HDMI Cable',
    'Travel Backpack',
    'Camera Tripod',
    'Microphone',
    'Tablet Case',
    'Power Adapter',
    'Fitness Tracker',
    'Computer Monitor',
    'Desk Organizer', 'Notebook', 'Ballpoint Pen Set', 'Sticky Note Pad',
    'Document Folder', 'Binder Clips', 'Shipping Label Roll', 'Packing Tape',
    'Bubble Mailer', 'Cardboard Box', 'Stretch Wrap', 'Safety Glasses',
    'Work Gloves', 'Reflective Vest', 'Ear Protection', 'Flashlight',
    'Tape Measure', 'Socket Set', 'Adjustable Wrench', 'Hex Key Set',
    'Screwdriver Kit', 'Utility Scissors', 'Level Tool', 'Rubber Mallet',
    'Paint Roller', 'Garden Hose', 'Plant Pot', 'Pruning Shears',
    'Storage Bin', 'Laundry Basket', 'Hanger Set', 'Cleaning Cloth',
    'Floor Mop', 'Dustpan', 'Dish Brush', 'Kitchen Tongs',
    'Measuring Cups', 'Cutting Board', 'Food Storage Container', 'Insulated Mug',
    'Dinner Plate', 'Mixing Bowl', 'Silicone Spatula', 'Can Opener',
    'Reusable Shopping Bag', 'Lunch Bag', 'Beach Towel', 'Bath Mat',
    'Pillow Cover', 'Fitted Sheet', 'Throw Blanket', 'Shower Curtain',
    'Yoga Mat', 'Resistance Band', 'Jump Rope', 'Tennis Ball Pack',
    'Basketball', 'Soccer Ball', 'Bike Pump', 'Bike Helmet',
    'Puzzle Box', 'Playing Card Deck', 'Building Brick Set', 'Paint Marker Set',
    'Drawing Paper', 'Watercolor Kit', 'Photo Frame', 'Wall Clock',
    'Cable Organizer', 'Surge Protector', 'Memory Card', 'Webcam',
    'Ethernet Cable', 'Screen Protector', 'USB Hub', 'External Hard Drive',
    'Rechargeable Battery Pack', 'Battery Charger', 'Digital Thermometer', 'Portable Fan'
];

export function seededRandom(seed) {

    let state = Number(seed) >>> 0;

    return () => {

        state += 0x6D2B79F5;

        let value = state;

        value = Math.imul(
            value ^ value >>> 15,
            value | 1
        );

        value ^= value + Math.imul(
            value ^ value >>> 7,
            value | 61
        );

        return (
            (value ^ value >>> 14) >>> 0
        ) / 4294967296;
    };
}

function shuffle(items, random) {

    const result = [...items];

    for (
        let i = result.length - 1;
        i > 0;
        i--
    ) {

        const j = Math.floor(
            random() * (i + 1)
        );

        [result[i], result[j]] =
            [result[j], result[i]];
    }

    return result;
}

export function createPickingInventory(random) {
    return PRODUCTS.map((name, index) => ({
        id: `INV-${index + 1}`,
        sku: `SKU-${1001 + index}`,
        name,
        location: `${String.fromCharCode(65 + Math.floor(index / 5))}-${String(index % 5 + 1).padStart(2, '0')}-${String(1 + Math.floor(random() * 3)).padStart(2, '0')}`,
        quantity: 100
    }));
}

export function createPickingOrders(inventory, count, random, history = []) {
    const targets = selectDeck(inventory.filter(item => item.quantity > 0), count, random, history, item => item.sku);
    return targets.map((item, index) => {
        const quantity = Math.min(item.quantity, 1 + Math.floor(random() * 5));
        const distractors = shuffle(inventory.filter(candidate => candidate.sku !== item.sku), random).slice(0, 5);
        return {
            id: `ORD-${10001 + index}`,
            sku: item.sku, name: item.name, location: item.location, quantity,
            choices: shuffle([item, ...distractors], random)
        };
    });
}

function formatTime(seconds) {

    const total = Math.max(
        0,
        Math.floor(seconds)
    );

    return [
        Math.floor(total / 60),
        total % 60
    ].map(
        value => String(value).padStart(2, '0')
    ).join(':');
}

function element(tag, text, className) {

    const node = document.createElement(tag);

    if (text !== undefined) {
        node.textContent = text;
    }

    if (className) {
        node.className = className;
    }

    return node;
}

export class PickingDepartment {

    constructor(options = {}) {

        this.options = {
            missionId: 'picking-training',
            seed: freshRunSeed(),
            usePracticeHistory: options.seed === undefined,
            sound: true,
            haptics: true,
            onComplete: null,
            onExit: null,
            ...options
        };

        this.mission = getMission(
            'picking',
            this.options.missionId
        );

        if (!this.mission?.available) {
            throw new Error(
                'Invalid picking mission.'
            );
        }

        this.difficulty = getDifficulty(
            this.mission.difficulty
        );

        this.random = seededRandom(
            this.options.seed
        );

        this.scanner = new Scanner({
            sound: this.options.sound,
            haptics: this.options.haptics,
            keyboard: true
        });

        this.inventory = [];
        this.orders = [];

        this.currentIndex = 0;
        this.completedOrders = 0;
        this.unitsPicked = 0;

        this.startedAt = null;
        this.finishedAt = null;

        this.status = 'ready';

        this.events = [];

        this.result = null;
        this.root = null;
        this.timer = null;

        this.feedbackMessage = '';
        this.feedbackSuccess = true;

        this.createInventory();
        this.createOrders();

        this.scanner.on('scan', result => {

            this.events.push({
                action: 'scan',
                orderIndex: this.currentIndex,
                type: result.type,
                value: result.value,
                success: result.success,
                elapsedMs: Math.round(
                    this.elapsedSeconds * 1000
                )
            });

            this.feedbackMessage =
                result.message;

            this.feedbackSuccess =
                result.success;

            if (
                result.success &&
                result.type === 'quantity'
            ) {
                return;
            }

            this.render();
        });

        this.scanner.on('complete', () => {
            this.completePick();
        });
    }

    /* INVENTORY GENERATION */

    createInventory() {
        this.inventory = createPickingInventory(this.random);
    }

    createOrders() {
        this.orderHistory = this.options.usePracticeHistory
            ? readPracticeHistory('picking', PICKING_CATALOG_VERSION)
            : [...(this.options.history || [])];
        this.orders = createPickingOrders(this.inventory, this.mission.orders, this.random, this.orderHistory);
    }

    /* GAME LIFECYCLE */

    get currentOrder() {
        return this.orders[this.currentIndex] ||
            null;
    }

    get elapsedSeconds() {

        if (this.startedAt === null) {
            return 0;
        }

        return Math.max(
            0,

            (
                (this.finishedAt ??
                    performance.now()) -
                this.startedAt
            ) / 1000
        );
    }

    start() {

        if (this.status !== 'ready') return;

        this.status = 'playing';

        this.startedAt = performance.now();

        this.events.push({
            action: 'start',
            missionId: this.mission.id,
            seed: this.options.seed,
            elapsedMs: 0
        });

        this.loadCurrentOrder();

        this.timer = setInterval(() => {
            this.updateClock();
        }, 250);

        this.render();
    }

    loadCurrentOrder() {

        const order = this.currentOrder;

        if (!order) {
            this.finish();
            return;
        }

        if (this.options.usePracticeHistory) rememberPracticeTask('picking', order.sku, PICKING_CATALOG_VERSION);
        this.scanner.beginPick({
            location: order.location,
            sku: order.sku,
            quantity: order.quantity
        });
    }

    scan(value) {

        if (this.status !== 'playing') {
            return null;
        }

        return this.scanner.scan(value);
    }

    completePick() {

        if (this.status !== 'playing') return;

        const order = this.currentOrder;

        if (!order) return;

        const inventoryItem =
            this.inventory.find(
                item => item.sku === order.sku
            );

        if (
            !inventoryItem ||
            inventoryItem.quantity < order.quantity
        ) {

            this.status = 'error';

            clearInterval(this.timer);

            this.feedbackMessage =
                'Inventory discrepancy detected. Restart mission.';

            this.render();

            return;
        }

        inventoryItem.quantity -= order.quantity;

        this.unitsPicked += order.quantity;

        this.completedOrders++;

        this.events.push({
            action: 'pick-complete',
            orderId: order.id,
            sku: order.sku,
            quantity: order.quantity,
            elapsedMs: Math.round(
                this.elapsedSeconds * 1000
            )
        });

        this.currentIndex++;

        if (
            this.currentIndex >=
            this.orders.length
        ) {
            this.finish();
            return;
        }

        this.loadCurrentOrder();

        this.render();
    }

    /* COMPETITIVE SCORING */

    get accuracy() {
        return this.scanner.accuracy;
    }

    get progress() {

        return Math.round(
            this.completedOrders /
            this.orders.length * 100
        );
    }

    get linesPerHour() {

        if (!this.elapsedSeconds) return 0;

        return Math.round(
            this.completedOrders /
            this.elapsedSeconds * 3600
        );
    }

    get unitsPerHour() {

        if (!this.elapsedSeconds) return 0;

        return Math.round(
            this.unitsPicked /
            this.elapsedSeconds * 3600
        );
    }

    calculateScore() {

        const completionRatio =
            this.completedOrders /
            this.orders.length;

        const completed =
            this.completedOrders ===
            this.orders.length;

        const accuracyRatio =
            this.accuracy / 100;

        const accuracyPoints = Math.round(
            accuracyRatio *
            completionRatio *
            5000
        );

        const completionPoints = Math.round(
            completionRatio * 3000
        );

        // Efficiency rewards require a clean,
        // fully completed mission.
        const efficiencyPoints =
            completed &&
            this.scanner.stats.incorrect === 0

                ? Math.round(
                    clamp(
                        this.mission.targetSeconds /
                        Math.max(
                            1,
                            this.elapsedSeconds
                        ),
                        0,
                        1
                    ) * 1000
                )

                : 0;

        const perfectBonus =
            completed &&
            this.scanner.stats.incorrect === 0

                ? 1000

                : 0;

        const total = clamp(
            accuracyPoints +
            completionPoints +
            efficiencyPoints +
            perfectBonus,
            0,
            10000
        );

        return {
            accuracyPoints,
            completionPoints,
            efficiencyPoints,
            perfectBonus,
            total
        };
    }

    getRank(score) {

        if (score >= 9500) {
            return 'Picking Legend';
        }

        if (score >= 9000) {
            return 'Warehouse GOAT';
        }

        if (score >= 8000) {
            return 'Pick Master';
        }

        if (score >= 7000) {
            return 'Elite Picker';
        }

        if (score >= 6000) {
            return 'Skilled Picker';
        }

        if (score >= 4000) {
            return 'Pallet Rookie';
        }

        return 'New Hire';
    }

    getAchievements() {

        const achievements = [];

        if (this.progress !== 100) {
            return achievements;
        }

        achievements.push({
            id: 'picking-complete',
            name: 'Mission Complete'
        });

        if (this.scanner.stats.incorrect === 0) {

            achievements.push({
                id: 'perfect-pick',
                name: 'Perfect Picker'
            });
        }

        if (
            this.scanner.stats.locationErrors === 0
        ) {

            achievements.push({
                id: 'location-master',
                name: 'Location Master'
            });
        }

        if (
            this.scanner.stats.productErrors === 0
        ) {

            achievements.push({
                id: 'sku-master',
                name: 'SKU Specialist'
            });
        }

        if (
            this.scanner.stats.quantityErrors === 0
        ) {

            achievements.push({
                id: 'quantity-master',
                name: 'Count Master'
            });
        }

        if (
            this.elapsedSeconds <=
                this.mission.targetSeconds &&

            this.scanner.stats.incorrect === 0
        ) {

            achievements.push({
                id: 'picking-efficiency',
                name: 'Efficiency Expert'
            });
        }

        return achievements;
    }

    finish() {

        if (this.status === 'complete') {
            return this.result;
        }

        if (this.progress !== 100) {
            return null;
        }

        this.finishedAt = performance.now();

        this.status = 'complete';

        clearInterval(this.timer);

        const breakdown =
            this.calculateScore();

        const rankedEligible =
            Boolean(this.mission.ranked) &&
            this.accuracy >= 90 &&
            this.progress === 100;

        const xp = Math.floor(
            breakdown.total / 10 *
            this.difficulty.multiplier
        );

        this.events.push({
            action: 'finish',
            elapsedMs: Math.round(
                this.elapsedSeconds * 1000
            )
        });

        this.result = {
            department: 'picking',

            missionId: this.mission.id,

            scoringVersion: PICKING_VERSION,
            catalogVersion: PICKING_CATALOG_VERSION,

            scenarioSeed: this.options.seed,

            difficulty: this.mission.difficulty,

            competitiveScore: breakdown.total,

            accuracy: this.accuracy,

            completedOrders: this.completedOrders,

            totalOrders: this.orders.length,

            unitsPicked: this.unitsPicked,

            linesPerHour: this.linesPerHour,

            unitsPerHour: this.unitsPerHour,

            elapsedSeconds: Math.round(
                this.elapsedSeconds
            ),

            errors: this.scanner.stats.incorrect,

            locationErrors:
                this.scanner.stats.locationErrors,

            productErrors:
                this.scanner.stats.productErrors,

            quantityErrors:
                this.scanner.stats.quantityErrors,

            rank: this.getRank(breakdown.total),

            xp,

            rankedEligible,

            verificationStatus: 'pending',

            breakdown,

            achievements: this.getAchievements(),

            replay: {
                version: PICKING_VERSION,
                catalogVersion: PICKING_CATALOG_VERSION,
                orderSkus: this.orders.map(order => order.sku),
                selectionHistory: [...this.orderHistory],

                seed: this.options.seed,

                missionId: this.mission.id,

                events: [...this.events]
            }
        };

        this.render();

        try {

            const callbackResult =
                this.options.onComplete?.(
                    this.result
                );

            Promise.resolve(callbackResult)
                .catch(console.error);

        } catch (error) {
            console.error(error);
        }

        return this.result;
    }

    /* USER INTERFACE */

    mount(container = document.body) {

        this.injectStyles();

        this.root = element(
            'section',
            undefined,
            'wj-picking'
        );

        container.appendChild(this.root);

        this.render();

        return this;
    }

    updateClock() {

        const clock =
            this.root?.querySelector(
                '[data-picking-clock]'
            );

        if (clock) {
            clock.textContent = formatTime(
                this.elapsedSeconds
            );
        }
    }

    button(text, callback, className = '') {

        const button = element(
            'button',
            text,
            `wj-pick-button ${className}`
        );

        button.type = 'button';

        button.addEventListener(
            'click',
            callback
        );

        return button;
    }

    metric(label, value) {

        const box = element(
            'div',
            undefined,
            'wj-pick-metric'
        );

        box.append(
            element('small', label),
            element('strong', String(value))
        );

        return box;
    }

    render() {

        if (!this.root) return;

        this.root.replaceChildren();

        const shell = element(
            'div',
            undefined,
            'wj-pick-shell'
        );

        const header = element(
            'header',
            undefined,
            'wj-pick-header'
        );

        header.append(
            element(
                'strong',
                'WAREHOUSE JOBZ'
            ),

            this.button(
                'Exit',
                () => this.exit(),
                'secondary'
            )
        );

        shell.append(header);

        shell.append(
            element(
                'h1',
                this.mission.name
            )
        );

        if (this.status === 'ready') {

            shell.append(
                element(
                    'p',
                    this.mission.description
                )
            );

            const info = element(
                'div',
                undefined,
                'wj-pick-panel'
            );

            info.append(
                element(
                    'h2',
                    'Your assignment'
                ),

                element(
                    'p',
                    `${this.orders.length} pick lines`
                ),

                element(
                    'p',
                    `Target time: ${
                        formatTime(
                            this.mission.targetSeconds
                        )
                    }`
                ),

                element(
                    'p',
                    'Verify the storage location, scan the SKU, and confirm the quantity.'
                )
            );

            shell.append(info);

            shell.append(
                this.button(
                    'START PICKING',
                    () => this.start(),
                    'primary'
                )
            );

        } else if (this.status === 'complete') {

            this.renderResults(shell);

        } else if (this.status === 'playing') {

            this.renderGameplay(shell);

        } else {

            shell.append(
                element(
                    'p',
                    this.feedbackMessage
                )
            );
        }

        this.root.append(shell);
    }

    renderGameplay(shell) {

        const order = this.currentOrder;

        if (!order) return;

        const metrics = element(
            'div',
            undefined,
            'wj-pick-metrics'
        );

        const clock = this.metric(
            'ELAPSED',
            formatTime(this.elapsedSeconds)
        );

        clock.querySelector('strong')
            .setAttribute(
                'data-picking-clock',
                ''
            );

        metrics.append(
            this.metric(
                'PICK LINES',
                `${this.completedOrders}/${this.orders.length}`
            ),

            this.metric(
                'ACCURACY',
                `${this.accuracy}%`
            ),

            clock
        );

        shell.append(metrics);

        const progress = element(
            'progress'
        );

        progress.max = this.orders.length;

        progress.value = this.completedOrders;

        shell.append(progress);

        const instruction = element(
            'div',
            undefined,
            'wj-pick-panel'
        );

        instruction.append(
            element(
                'small',
                `RF INSTRUCTION • ${order.id}`
            ),

            element(
                'h2',
                order.location,
                'wj-pick-location'
            ),

            element(
                'p',
                order.name
            ),

            element(
                'p',
                `SKU: ${order.sku}`
            ),

            element(
                'strong',
                `Required quantity: ${order.quantity}`
            )
        );

        shell.append(instruction);

        if (this.feedbackMessage) {

            shell.append(
                element(
                    'div',
                    this.feedbackMessage,

                    this.feedbackSuccess
                        ? 'wj-pick-feedback good'
                        : 'wj-pick-feedback bad'
                )
            );
        }

        const state = this.scanner.state;

        if (
            state === 'location' ||
            state === 'product'
        ) {

            shell.append(
                element(
                    'h3',

                    state === 'location'

                        ? '1. Scan storage location'

                        : '2. Scan product SKU'
                )
            );

            const grid = element(
                'div',
                undefined,
                'wj-pick-grid'
            );

            for (const item of order.choices) {

                const value =
                    state === 'location'

                        ? item.location

                        : item.sku;

                const label =
                    state === 'location'

                        ? `📦 ${item.location}`

                        : `${item.name} — ${item.sku}`;

                grid.append(
                    this.button(
                        label,
                        () => this.scan(value)
                    )
                );
            }

            shell.append(grid);

        } else if (state === 'quantity') {

            shell.append(
                element(
                    'h3',
                    '3. Confirm picked quantity'
                )
            );

            const grid = element(
                'div',
                undefined,
                'wj-pick-grid'
            );

            for (let quantity = 1;
                quantity <= 6;
                quantity++
            ) {

                grid.append(
                    this.button(
                        String(quantity),

                        () => this.scan(
                            String(quantity)
                        )
                    )
                );
            }

            shell.append(grid);
        }

        const form = element(
            'form',
            undefined,
            'wj-pick-scan-form'
        );

        const input = element('input');

        input.type = 'text';

        input.placeholder =
            state === 'quantity'
                ? 'Enter quantity'
                : 'Enter or scan barcode';

        input.autocomplete = 'off';

        input.setAttribute(
            'aria-label',
            input.placeholder
        );

        if (state === 'quantity') {
            input.inputMode = 'numeric';
        }

        const submit = element(
            'button',
            'SCAN',
            'wj-pick-button primary'
        );

        submit.type = 'submit';

        form.append(input, submit);

        form.addEventListener(
            'submit',
            event => {

                event.preventDefault();

                this.scan(input.value);
            }
        );

        shell.append(form);
    }

    renderResults(shell) {

        const result = this.result;

        if (!result) return;

        const hero = element(
            'div',
            undefined,
            'wj-pick-result'
        );

        hero.append(
            element(
                'small',
                'MISSION COMPLETE'
            ),

            element(
                'h2',
                result.competitiveScore
                    .toLocaleString()
            ),

            element(
                'p',
                'OUT OF 10,000 POINTS'
            ),

            element(
                'strong',
                result.rank
            )
        );

        shell.append(hero);

        const metrics = element(
            'div',
            undefined,
            'wj-pick-metrics'
        );

        metrics.append(
            this.metric(
                'ACCURACY',
                `${result.accuracy}%`
            ),

            this.metric(
                'UNITS PICKED',
                result.unitsPicked
            ),

            this.metric(
                'XP',
                result.xp
            ),

            this.metric(
                'PICK LINES',
                result.completedOrders
            ),

            this.metric(
                'UNITS/HOUR',
                result.unitsPerHour
            ),

            this.metric(
                'ERRORS',
                result.errors
            )
        );

        shell.append(metrics);

        const feedback = element(
            'div',
            undefined,
            'wj-pick-panel'
        );

        feedback.append(
            element(
                'h3',
                'Training feedback'
            ),

            element(
                'p',
                `Location errors: ${result.locationErrors}`
            ),

            element(
                'p',
                `SKU errors: ${result.productErrors}`
            ),

            element(
                'p',
                `Quantity errors: ${result.quantityErrors}`
            )
        );

        if (!result.errors) {

            feedback.append(
                element(
                    'p',
                    'Excellent work. Every scan was correct.'
                )
            );

        } else {

            feedback.append(
                element(
                    'p',
                    'Review RF instructions before confirming each pick.'
                )
            );
        }

        shell.append(feedback);

        const achievements = element(
            'div',
            undefined,
            'wj-pick-panel'
        );

        achievements.append(
            element(
                'h3',
                'Achievements'
            )
        );

        for (const achievement of
            result.achievements
        ) {

            achievements.append(
                element(
                    'p',
                    `🏆 ${achievement.name}`
                )
            );
        }

        shell.append(achievements);

        shell.append(
            element(
                'p',

                result.rankedEligible

                    ? 'Competitive result — pending server verification.'

                    : 'Practice or unranked result.'
            )
        );

        shell.append(
            this.button(
                'RETURN TO DEPARTMENTS',
                () => this.exit(),
                'primary'
            )
        );
    }

    exit() {

        const callback =
            this.options.onExit;

        this.dispose();

        callback?.();
    }

    dispose() {

        clearInterval(this.timer);

        this.scanner.dispose();

        this.root?.remove();

        this.root = null;

        if (this.status !== 'complete') {
            this.status = 'cancelled';
        }
    }

    /* MOBILE-FIRST STYLES */

    injectStyles() {

        if (
            document.getElementById(
                'wj-picking-styles'
            )
        ) return;

        const style = element('style');

        style.id = 'wj-picking-styles';

        style.textContent = `
            .wj-picking {
                position: fixed;
                inset: 0;
                z-index: 10000;
                overflow-y: auto;
                overscroll-behavior: contain;
                background: #10151c;
                color: #f8fafc;
                font-family: system-ui, sans-serif;
                padding: 20px;
                padding-top: max(
                    20px,
                    env(safe-area-inset-top)
                );
                padding-bottom: max(
                    24px,
                    env(safe-area-inset-bottom)
                );
                box-sizing: border-box;
                touch-action: pan-y;
            }

            .wj-picking * {
                box-sizing: border-box;
            }

            .wj-pick-shell {
                width: 100%;
                max-width: 760px;
                margin: auto;
            }

            .wj-pick-header {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 12px;
                color: #facc15;
                margin-bottom: 24px;
            }

            .wj-picking h1 {
                font-size: clamp(
                    24px, 5vw, 38px
                );
                line-height: 1.15;
                margin: 16px 0;
            }

            .wj-picking h2,
            .wj-picking h3 {
                margin: 12px 0;
            }

            .wj-picking p {
                line-height: 1.5;
                margin: 10px 0;
            }

            .wj-pick-panel {
                background: #202936;
                border: 1px solid #344052;
                border-radius: 16px;
                padding: 20px;
                margin: 16px 0;
            }

            .wj-pick-location {
                color: #facc15;
                font-size: 36px;
                letter-spacing: 2px;
            }

            .wj-pick-metrics {
                display: grid;
                grid-template-columns:
                    repeat(3, minmax(0, 1fr));
                gap: 10px;
                margin: 16px 0;
            }

            .wj-pick-metric {
                background: #202936;
                border-radius: 12px;
                padding: 14px 8px;
                text-align: center;
            }

            .wj-pick-metric small {
                display: block;
                font-size: 10px;
                color: #a8b3c5;
                margin-bottom: 6px;
            }

            .wj-pick-metric strong {
                font-size: clamp(
                    18px, 4vw, 26px
                );
                color: #facc15;
            }

            .wj-pick-grid {
                display: grid;
                grid-template-columns:
                    repeat(3, minmax(0, 1fr));
                gap: 10px;
                margin: 14px 0;
            }

            .wj-pick-button {
                min-height: 52px;
                padding: 14px;
                background: #293444;
                color: white;
                border: 1px solid #465367;
                border-radius: 12px;
                font-size: 14px;
                font-weight: 700;
                cursor: pointer;
                touch-action: manipulation;
                overflow-wrap: anywhere;
            }

            .wj-pick-button:active {
                transform: scale(.97);
            }

            .wj-pick-button:focus-visible {
                outline: 3px solid #facc15;
                outline-offset: 3px;
            }

            .wj-pick-button.primary {
                background: #facc15;
                color: #111827;
                border-color: #facc15;
            }

            .wj-pick-button.secondary {
                background: transparent;
            }

            .wj-pick-shell > .primary {
                width: 100%;
                margin: 12px 0;
            }

            .wj-pick-scan-form {
                display: flex;
                gap: 10px;
                margin-top: 20px;
            }

            .wj-pick-scan-form input {
                min-width: 0;
                flex: 1;
                background: #0b1018;
                border: 1px solid #465367;
                color: white;
                padding: 14px;
                border-radius: 12px;
                font-size: 16px;
            }

            .wj-pick-feedback {
                border-radius: 10px;
                padding: 12px;
                margin: 12px 0;
            }

            .wj-pick-feedback.good {
                background: #14532d;
                color: #bbf7d0;
            }

            .wj-pick-feedback.bad {
                background: #7f1d1d;
                color: #fecaca;
            }

            .wj-picking progress {
                width: 100%;
                accent-color: #facc15;
                height: 12px;
            }

            .wj-pick-result {
                text-align: center;
                padding: 30px 15px;
                background: #202936;
                border-radius: 18px;
            }

            .wj-pick-result h2 {
                font-size: clamp(
                    48px, 12vw, 76px
                );
                color: #facc15;
                margin: 8px 0;
            }

            @media (max-width: 480px) {

                .wj-picking {
                    padding-left: 12px;
                    padding-right: 12px;
                }

                .wj-pick-grid {
                    grid-template-columns:
                        repeat(2, minmax(0, 1fr));
                }

                .wj-pick-panel {
                    padding: 16px;
                }
            }

            @media (prefers-reduced-motion: reduce) {

                .wj-pick-button:active {
                    transform: none;
                }
            }
        `;

        document.head.appendChild(style);
    }
}

export default PickingDepartment;
