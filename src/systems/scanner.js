
/* =========================================================
   WAREHOUSE JOBZ SIMULATOR
   Virtual RF Scanner
   src/systems/scanner.js
   ========================================================= */

export const SCANNER_VERSION = 'wj-scanner-v1';

export const SCANNER_STATES = Object.freeze({
    IDLE: 'idle',
    LOCATION: 'location',
    PRODUCT: 'product',
    QUANTITY: 'quantity',
    COMPLETE: 'complete'
});

export function normalizeBarcode(value) {
    return String(value ?? '')
        .trim()
        .toUpperCase();
}

export class Scanner {

    constructor(options = {}) {

        this.options = {
            sound: true,
            haptics: true,
            keyboard: false,
            minBarcodeLength: 3,
            ...options
        };

        this.state = SCANNER_STATES.IDLE;

        this.expected = {
            location: null,
            sku: null,
            quantity: null
        };

        this.listeners = new Map();

        this.history = [];

        this.stats = {
            attempts: 0,
            correct: 0,
            incorrect: 0,
            locationErrors: 0,
            productErrors: 0,
            quantityErrors: 0
        };

        this.audioContext = null;
        this.keyboardBuffer = '';
        this.lastKeyTime = 0;

        this.boundKeydown =
            this.handleKeydown.bind(this);

        if (this.options.keyboard) {
            this.enableKeyboard();
        }
    }

    on(event, callback) {

        if (!this.listeners.has(event)) {
            this.listeners.set(event, new Set());
        }

        this.listeners.get(event).add(callback);

        return () => {
            this.listeners.get(event)?.delete(callback);
        };
    }

    emit(event, payload) {

        for (
            const callback of
            this.listeners.get(event) || []
        ) {
            try {
                callback(payload);
            } catch (error) {
                console.error(
                    'Scanner listener error:',
                    error
                );
            }
        }
    }

    enableKeyboard() {

        if (typeof window === 'undefined') return;

        window.removeEventListener(
            'keydown',
            this.boundKeydown
        );

        window.addEventListener(
            'keydown',
            this.boundKeydown
        );
    }

    disableKeyboard() {

        if (typeof window === 'undefined') return;

        window.removeEventListener(
            'keydown',
            this.boundKeydown
        );
    }

    handleKeydown(event) {

        if (
            event.ctrlKey ||
            event.metaKey ||
            event.altKey ||
            event.repeat
        ) {
            return;
        }

        const target = event.target;

        if (
            target?.matches?.(
                'input, textarea, select, [contenteditable="true"]'
            )
        ) {
            return;
        }

        if (
            this.state === SCANNER_STATES.IDLE ||
            this.state === SCANNER_STATES.COMPLETE
        ) {
            return;
        }

        const now = performance.now();

        if (now - this.lastKeyTime > 500) {
            this.keyboardBuffer = '';
        }

        this.lastKeyTime = now;

        if (event.key === 'Enter') {

            const barcode = this.keyboardBuffer;

            this.keyboardBuffer = '';

            if (
                barcode.length >=
                this.options.minBarcodeLength
            ) {
                event.preventDefault();
                this.scan(barcode);
            }

            return;
        }

        if (event.key.length === 1) {
            this.keyboardBuffer += event.key;

            if (this.keyboardBuffer.length > 128) {
                this.keyboardBuffer = '';
            }
        }
    }

    beginPick({
        location,
        sku,
        quantity
    }) {

        const expectedLocation =
            normalizeBarcode(location);

        const expectedSku =
            normalizeBarcode(sku);

        if (
            !expectedLocation ||
            !expectedSku ||
            !Number.isInteger(quantity) ||
            quantity < 1
        ) {
            throw new Error(
                'Invalid scanner pick configuration.'
            );
        }

        this.expected = {
            location: expectedLocation,
            sku: expectedSku,
            quantity
        };

        this.state = SCANNER_STATES.LOCATION;

        this.emit('state', this.snapshot());

        return this.snapshot();
    }

    scan(rawValue) {

        const value = normalizeBarcode(rawValue);

        if (!value) {
            return {
                success: false,
                message: 'Enter or scan a barcode.'
            };
        }

        switch (this.state) {

            case SCANNER_STATES.LOCATION:
                return this.scanLocation(value);

            case SCANNER_STATES.PRODUCT:
                return this.scanProduct(value);

            case SCANNER_STATES.QUANTITY:
                return this.confirmQuantity(value);

            default:
                return {
                    success: false,
                    message: 'No active scan task.'
                };
        }
    }

    scanLocation(value) {

        if (
            this.state !== SCANNER_STATES.LOCATION
        ) {
            return {
                success: false,
                message: 'Location scan is not expected.'
            };
        }

        const barcode = normalizeBarcode(value);

        const correct =
            barcode === this.expected.location;

        if (!correct) {

            return this.record(
                false,
                'location',
                barcode,
                'Incorrect storage location.'
            );
        }

        this.state = SCANNER_STATES.PRODUCT;

        return this.record(
            true,
            'location',
            barcode,
            'Location verified. Scan product.'
        );
    }

    scanProduct(value) {

        if (
            this.state !== SCANNER_STATES.PRODUCT
        ) {
            return {
                success: false,
                message: 'Verify the location first.'
            };
        }

        const barcode = normalizeBarcode(value);

        const correct =
            barcode === this.expected.sku;

        if (!correct) {

            return this.record(
                false,
                'product',
                barcode,
                'Incorrect SKU. Verify the product.'
            );
        }

        this.state = SCANNER_STATES.QUANTITY;

        return this.record(
            true,
            'product',
            barcode,
            'Product verified. Confirm quantity.'
        );
    }

    confirmQuantity(value) {

        if (
            this.state !== SCANNER_STATES.QUANTITY
        ) {
            return {
                success: false,
                message: 'Verify the product first.'
            };
        }

        const text = String(value).trim();

        const quantity = /^\d+$/.test(text)
            ? Number(text)
            : NaN;

        if (
            !Number.isSafeInteger(quantity) ||
            quantity !== this.expected.quantity
        ) {

            return this.record(
                false,
                'quantity',
                text,
                'Incorrect quantity. Recount the items.'
            );
        }

        this.state = SCANNER_STATES.COMPLETE;

        const result = this.record(
            true,
            'quantity',
            quantity,
            'Pick confirmed successfully.'
        );

        this.emit('complete', {
            ...this.expected
        });

        return result;
    }

    record(success, type, value, message) {

        this.stats.attempts++;

        if (success) {

            this.stats.correct++;

        } else {

            this.stats.incorrect++;

            if (type === 'location') {
                this.stats.locationErrors++;
            }

            if (type === 'product') {
                this.stats.productErrors++;
            }

            if (type === 'quantity') {
                this.stats.quantityErrors++;
            }
        }

        const result = {
            success,
            type,
            value,
            message,
            state: this.state,
            timestamp: Date.now()
        };

        this.history.push(result);

        this.feedback(success);

        this.emit('scan', result);
        this.emit('state', this.snapshot());

        return result;
    }

    feedback(success) {

        if (this.options.haptics) {

            try {
                navigator.vibrate?.(
                    success ? 25 : [60, 40, 60]
                );
            } catch {
                // Device may not support vibration.
            }
        }

        if (!this.options.sound) return;

        try {

            const AudioContext =
                window.AudioContext ||
                window.webkitAudioContext;

            if (!AudioContext) return;

            this.audioContext ||=
                new AudioContext();

            const ctx = this.audioContext;

            if (ctx.state === 'suspended') {
                ctx.resume().catch(() => {});
            }

            const oscillator =
                ctx.createOscillator();

            const gain = ctx.createGain();

            oscillator.type = success
                ? 'sine'
                : 'triangle';

            oscillator.frequency.value =
                success ? 1100 : 220;

            gain.gain.setValueAtTime(
                0.08,
                ctx.currentTime
            );

            gain.gain.exponentialRampToValueAtTime(
                0.001,
                ctx.currentTime + 0.15
            );

            oscillator.connect(gain);
            gain.connect(ctx.destination);

            oscillator.start();
            oscillator.stop(
                ctx.currentTime + 0.16
            );

        } catch {
            // Audio is optional.
        }
    }

    get accuracy() {

        if (!this.stats.attempts) return 100;

        return Math.round(
            this.stats.correct /
            this.stats.attempts * 100
        );
    }

    snapshot() {

        return {
            version: SCANNER_VERSION,

            state: this.state,

            expected: {
                ...this.expected
            },

            stats: {
                ...this.stats
            },

            accuracy: this.accuracy,

            history: this.history.slice(-100)
        };
    }

    reset() {

        this.state = SCANNER_STATES.IDLE;

        this.expected = {
            location: null,
            sku: null,
            quantity: null
        };

        this.history = [];

        for (const key of Object.keys(this.stats)) {
            this.stats[key] = 0;
        }

        this.keyboardBuffer = '';

        this.emit('state', this.snapshot());
    }

    dispose() {

        this.disableKeyboard();

        this.listeners.clear();

        if (this.audioContext) {

            this.audioContext.close()
                .catch(() => {});

            this.audioContext = null;
        }
    }
}

export default Scanner;
