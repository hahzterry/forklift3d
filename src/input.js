
/**
 * WarehouseJobz Forklift Legends
 * Universal Input Controller
 *
 * Supports:
 * - Keyboard and mouse
 * - Xbox / PlayStation gamepads
 * - iOS / Android multitouch
 * - Virtual analog joystick
 * - Mobile hydraulic controls
 * - Context-sensitive driving and walking
 *
 * Compatible with the original Input.poll() interface.
 */

export const BINDINGS = Object.freeze({
	seated: [
		['W / ↑', 'Accelerator'],
		['S / ↓ / Space', 'Service brake'],
		['Q', 'Inching pedal'],
		['A / D or ← / →', 'Steer'],
		['F / N / R', 'Forward / Neutral / Reverse'],
		['I / K', 'Lift / Lower forks'],
		['J / L', 'Tilt mast back / forward'],
		['U / O', 'Side shift left / right'],
		['T', 'Ignition / Engine start'],
		['B', 'Seatbelt'],
		['P', 'Parking brake'],
		['H', 'Horn'],
		['G', 'Lights'],
		['E', 'Exit forklift'],
		['C / V', 'Camera / Look behind'],
	],

	foot: [
		['W A S D', 'Walk'],
		['Shift', 'Run'],
		['Mouse', 'Look'],
		['E or 1–9', 'Interact'],
		['C', 'Camera'],
	],

	common: [
		['Tab', 'Shift tasks'],
		['Esc', 'Pause menu'],
		['F1', 'Controls'],
	],

	mobile: [
		['Joystick', 'Steer / Walk'],
		['GAS', 'Accelerate'],
		['BRAKE', 'Service brake'],
		['F / N / R', 'Transmission'],
		['LIFT / LOWER', 'Fork height'],
		['TILT', 'Mast tilt'],
		['SHIFT', 'Side shift'],
		['Swipe', 'Look around'],
		['USE', 'Interact / Exit'],
	],

	gamepad: [
		['Left stick', 'Steer / Walk'],
		['RT', 'Accelerator'],
		['LT', 'Brake'],
		['LB', 'Inching'],
		['Right stick', 'Hydraulics / Look'],
		['X', 'Horn'],
		['D-Pad', 'Side shift'],
	],
});

const PAD_BUTTONS = [
	'PadA',
	'PadB',
	'PadX',
	'PadY',
	'PadLB',
	'PadRB',
	'PadLT',
	'PadRT',
	'PadBack',
	'PadStart',
	'PadL3',
	'PadR3',
	'PadUp',
	'PadDown',
	'PadLeft',
	'PadRight',
];

const BLOCKED_KEYS = new Set([
	'Tab',
	'Space',
	'ArrowUp',
	'ArrowDown',
	'ArrowLeft',
	'ArrowRight',
	'F1',
	'PageUp',
	'PageDown',
]);

const clamp = (value, min, max) =>
	Math.min(max, Math.max(min, value));

const finite = (value) =>
	Number.isFinite(value) ? value : 0;

const deadzone = (value, threshold = 0.12) => {
	value = clamp(finite(value), -1, 1);

	const magnitude = Math.abs(value);

	if (magnitude <= threshold) return 0;

	return (
		Math.sign(value) *
		((magnitude - threshold) / (1 - threshold))
	);
};

const createTouchState = () => ({
	steer: 0,
	accel: 0,
	brake: 0,
	inching: 0,
	lift: 0,
	tilt: 0,
	sideShift: 0,
	moveX: 0,
	moveY: 0,
	lookX: 0,
	lookY: 0,
	horn: false,
	lookBack: false,
	run: false,
	joystickActive: false,
});

const createPadState = () => ({
	connected: false,
	lt: 0,
	rt: 0,
	lb: false,
	x: false,
	r3: false,
	l3: false,
	dLeft: false,
	dRight: false,
	lx: 0,
	ly: 0,
	rx: 0,
	ry: 0,
	lookX: 0,
	lookY: 0,
	lookMode: false,
	pressed: [],
	released: [],
});

export class Input {
	constructor(target, options = {}) {
		if (!target) {
			throw new Error('Input requires a game target.');
		}

		this.target = target;

		this.options = {
			mobileControls: true,
			forceMobile: false,
			haptics: true,
			lookSensitivity: 1.15,
			gamepadDeadzone: 0.12,
			joystickDeadzone: 0.08,
			joystickRadius: 48,
			mode: 'seated',
			...options,
		};

		this.keys = new Set();
		this.virtualKeys = new Set();

		this.pressed = [];
		this.released = [];

		this.mouseDX = 0;
		this.mouseDY = 0;

		this.locked = false;
		this.enabled = true;
		this.disposed = false;

		this.mode =
			this.options.mode === 'foot'
				? 'foot'
				: 'seated';

		this.direction = 'neutral';

		this.touch = createTouchState();

		this.ramp = {
			accel: 0,
			brake: 0,
			inching: 0,
		};

		this.padPrev = [];
		this.padIndex = null;
		this.padReady = false;

		this.activePointers = new Map();
		this.lookPointers = new Map();

		this.joystickPointer = null;

		this.mobileRoot = null;
		this.mobileStyle = null;
		this.joystickKnob = null;

		this.listeners = [];

		this.mobileQuery = window.matchMedia(
			'(pointer: coarse), (any-pointer: coarse)'
		);

		this.isMobile =
			this.options.forceMobile ||
			this.mobileQuery.matches ||
			navigator.maxTouchPoints > 0;

		this._bindEvents();

		if (
			this.options.mobileControls &&
			this.isMobile
		) {
			this._createMobileControls();
		}
	}

	/**
	 * Register removable event listeners.
	 */
	_listen(target, event, handler, options) {
		target.addEventListener(
			event,
			handler,
			options
		);

		this.listeners.push(() => {
			target.removeEventListener(
				event,
				handler,
				options
			);
		});
	}

	_bindEvents() {
		this._listen(
			window,
			'keydown',
			(e) => this._key(e, true)
		);

		this._listen(
			window,
			'keyup',
			(e) => this._key(e, false)
		);

		this._listen(
			window,
			'mousemove',
			(e) => {
				if (!this.enabled || !this.locked) return;

				this.mouseDX += finite(e.movementX);
				this.mouseDY += finite(e.movementY);
			}
		);

		this._listen(
			document,
			'pointerlockchange',
			() => {
				this.locked =
					document.pointerLockElement ===
					this.target;

				this.mouseDX = 0;
				this.mouseDY = 0;
			}
		);

		this._listen(window, 'blur', () => {
			this.reset();
		});

		this._listen(window, 'pagehide', () => {
			this.reset();
		});

		this._listen(
			document,
			'visibilitychange',
			() => {
				if (document.hidden) {
					this.reset();
				}
			}
		);

		this._listen(
			window,
			'gamepaddisconnected',
			(e) => {
				if (e.gamepad.index === this.padIndex) {
					this.padPrev = [];
					this.padIndex = null;
					this.padReady = false;
				}
			}
		);

		this._listen(window, 'resize', () => {
			this.resetTouch();
		});

		this._listen(
			this.target,
			'pointerdown',
			(e) => this._startLook(e)
		);

		this._listen(
			this.target,
			'pointermove',
			(e) => this._moveLook(e)
		);

		this._listen(
			this.target,
			'pointerup',
			(e) => this._endLook(e)
		);

		this._listen(
			this.target,
			'pointercancel',
			(e) => this._endLook(e)
		);

		this._listen(
			this.target,
			'lostpointercapture',
			(e) => this._endLook(e)
		);
	}

	/**
	 * Switch controls between forklift and walking.
	 */
	setMode(mode) {
		const next =
			mode === 'foot' ? 'foot' : 'seated';

		if (this.mode === next) return;

		this.resetTouch();

		this.mode = next;

		if (this.mobileRoot) {
			this.mobileRoot.dataset.mode = next;
		}
	}

	setEnabled(enabled) {
		this.enabled = Boolean(enabled);

		if (!this.enabled) {
			this.reset();
		}

		if (this.mobileRoot) {
			this.mobileRoot.hidden = !this.enabled;
		}
	}

	setMobileVisible(visible) {
		if (!visible) {
			this.resetTouch();
		}

		if (visible && !this.mobileRoot) {
			this._createMobileControls();
		}

		if (this.mobileRoot) {
			this.mobileRoot.hidden =
				!visible || !this.enabled;
		}
	}

	setDirection(direction) {
		const valid = [
			'forward',
			'neutral',
			'reverse',
		];

		if (!valid.includes(direction)) return;

		this.direction = direction;

		if (!this.mobileRoot) return;

		this.mobileRoot
			.querySelectorAll('[data-direction]')
			.forEach((button) => {
				const selected =
					button.dataset.direction === direction;

				button.classList.toggle(
					'wj-active',
					selected
				);

				button.setAttribute(
					'aria-pressed',
					String(selected)
				);
			});
	}

	/**
	 * Reset all active controls.
	 */
	reset() {
		const held = new Set([
			...this.keys,
			...this.virtualKeys,
		]);

		this.keys.clear();
		this.virtualKeys.clear();

		this.pressed = [];
		this.released = [...held];

		this.mouseDX = 0;
		this.mouseDY = 0;

		this.ramp.accel = 0;
		this.ramp.brake = 0;
		this.ramp.inching = 0;

		this.padPrev = [];
		this.padReady = false;

		this.resetTouch();
	}

	resetTouch() {
		for (const key of this.virtualKeys) {
			if (!this.keys.has(key)) {
				this.released.push(key);
			}
		}

		this.virtualKeys.clear();

		this.touch = createTouchState();

		this.activePointers.clear();
		this.lookPointers.clear();

		this.joystickPointer = null;

		if (this.joystickKnob) {
			this.joystickKnob.style.transform =
				'translate(-50%, -50%)';
		}

		if (this.mobileRoot) {
			this.mobileRoot
				.querySelectorAll('.wj-held')
				.forEach((element) => {
					element.classList.remove('wj-held');
				});
		}
	}

	dispose() {
		if (this.disposed) return;

		this.reset();

		for (const remove of this.listeners) {
			remove();
		}

		this.listeners = [];

		this.mobileRoot?.remove();
		this.mobileStyle?.remove();

		this.mobileRoot = null;
		this.mobileStyle = null;

		this.disposed = true;
	}

	requestLock() {
		if (
			!this.enabled ||
			this.locked ||
			this.isMobile
		) {
			return;
		}

		if (!this.target.requestPointerLock) return;

		try {
			const result =
				this.target.requestPointerLock();

			if (result?.catch) {
				result.catch(() => {});
			}
		} catch {
			// Pointer lock may be unavailable in iframes.
		}
	}

	_key(e, down) {
		const element = e.target;

		const editable =
			element?.isContentEditable ||
			['INPUT', 'TEXTAREA', 'SELECT'].includes(
				element?.tagName
			);

		const key = e.code;

		if (!down) {
			const wasHeld = this.keys.delete(key);

			if (
				wasHeld &&
				!this.virtualKeys.has(key)
			) {
				this.released.push(key);
			}

			return;
		}

		if (editable || !this.enabled) return;

		if (
			e.ctrlKey ||
			e.metaKey ||
			e.altKey
		) {
			return;
		}

		if (BLOCKED_KEYS.has(key)) {
			e.preventDefault();
		}

		if (
			!this.keys.has(key) &&
			!this.virtualKeys.has(key)
		) {
			this.pressed.push(key);
		}

		this.keys.add(key);
	}

	down(...codes) {
		return codes.some(
			(code) =>
				this.keys.has(code) ||
				this.virtualKeys.has(code)
		);
	}

	_virtualKey(code, down) {
		if (!this.enabled) return;

		if (down) {
			if (!this.down(code)) {
				this.pressed.push(code);
			}

			this.virtualKeys.add(code);
		} else {
			const held =
				this.virtualKeys.delete(code);

			if (held && !this.keys.has(code)) {
				this.released.push(code);
			}
		}
	}

	_pulse(code) {
		if (!this.enabled) return;

		this.pressed.push(code);
		this.released.push(code);

		this._vibrate(12);
	}

	_vibrate(duration = 10) {
		if (!this.options.haptics) return;

		try {
			navigator.vibrate?.(duration);
		} catch {
			// Vibration is optional.
		}
	}

	/**
	 * Swipe camera controls.
	 */
	_startLook(e) {
		if (
			!this.enabled ||
			e.pointerType !== 'touch'
		) {
			return;
		}

		if (this.lookPointers.size > 0) return;

		this.lookPointers.set(e.pointerId, {
			x: e.clientX,
			y: e.clientY,
		});

		try {
			this.target.setPointerCapture(
				e.pointerId
			);
		} catch {
			// Pointer capture is optional.
		}
	}

	_moveLook(e) {
		const pointer =
			this.lookPointers.get(e.pointerId);

		if (!pointer || !this.enabled) return;

		const sensitivity =
			this.options.lookSensitivity;

		this.touch.lookX +=
			(e.clientX - pointer.x) * sensitivity;

		this.touch.lookY +=
			(e.clientY - pointer.y) * sensitivity;

		pointer.x = e.clientX;
		pointer.y = e.clientY;
	}

	_endLook(e) {
		this.lookPointers.delete(e.pointerId);
	}

	/**
	 * Build the mobile control interface.
	 */
	_createMobileControls() {
		if (this.mobileRoot || this.disposed) return;

		this._injectMobileStyles();

		const root = document.createElement('div');

		root.className = 'wj-mobile-controls';
		root.dataset.mode = this.mode;

		root.setAttribute(
			'aria-label',
			'Mobile forklift controls'
		);

		root.innerHTML = `
			<div class="wj-top-controls">
				<button data-key="Escape"
					aria-label="Pause">Ⅱ</button>

				<button data-key="KeyC"
					aria-label="Change camera">CAM</button>

				<button data-key="Tab"
					aria-label="View tasks">TASKS</button>
			</div>

			<div class="wj-left-controls">
				<div class="wj-direction wj-seated">
					<button data-direction="forward"
						data-key="KeyF">F</button>

					<button data-direction="neutral"
						data-key="KeyN">N</button>

					<button data-direction="reverse"
						data-key="KeyR">R</button>
				</div>

				<div class="wj-joystick"
					aria-label="Movement joystick">

					<div class="wj-joystick-ring"></div>

					<span class="wj-arrow wj-up">▲</span>
					<span class="wj-arrow wj-down">▼</span>
					<span class="wj-arrow wj-left">◀</span>
					<span class="wj-arrow wj-right">▶</span>

					<div class="wj-joystick-knob"></div>
				</div>

				<div class="wj-mini-row wj-seated">
					<button data-hold-key="KeyT">KEY</button>
					<button data-key="KeyB">BELT</button>
					<button data-key="KeyP">PARK</button>
				</div>
			</div>

			<div class="wj-right-controls">
				<div class="wj-hydraulics wj-seated">
					<button data-axis="lift"
						data-value="1">LIFT ↑</button>

					<button data-axis="lift"
						data-value="-1">LOWER ↓</button>

					<button data-axis="tilt"
						data-value="1">TILT ↶</button>

					<button data-axis="tilt"
						data-value="-1">TILT ↷</button>

					<button data-axis="sideShift"
						data-value="-1">SHIFT ←</button>

					<button data-axis="sideShift"
						data-value="1">SHIFT →</button>
				</div>

				<div class="wj-pedals wj-seated">
					<button class="wj-brake"
						data-axis="brake"
						data-value="1">BRAKE</button>

					<button class="wj-gas"
						data-axis="accel"
						data-value="1">GAS</button>
				</div>

				<div class="wj-mini-row wj-seated">
					<button data-axis="inching"
						data-value="1">CREEP</button>

					<button data-hold-key="KeyH">HORN</button>

					<button data-hold-key="KeyV">LOOK</button>

					<button data-key="KeyG">LIGHT</button>
				</div>

				<div class="wj-foot-actions wj-foot">
					<button data-hold-key="ShiftLeft">RUN</button>
				</div>

				<button class="wj-use"
					data-key="KeyE">
					<span class="wj-seated">EXIT</span>
					<span class="wj-foot">USE</span>
				</button>
			</div>

			<div class="wj-portrait-tip">
				↻ Rotate for the best experience
			</div>
		`;

		document.body.appendChild(root);

		this.mobileRoot = root;

		root.hidden = !this.enabled;

		const joystick =
			root.querySelector('.wj-joystick');

		this.joystickKnob =
			root.querySelector('.wj-joystick-knob');

		this._bindJoystick(joystick);

		root.querySelectorAll('button')
			.forEach((button) => {
				this._bindMobileButton(button);
			});

		this._listen(root, 'contextmenu', (e) => {
			e.preventDefault();
		});

		this.setDirection(this.direction);
	}

	/**
	 * Analog virtual joystick.
	 */
	_bindJoystick(element) {
		const update = (e) => {
			if (
				this.joystickPointer !== e.pointerId
			) {
				return;
			}

			const rect =
				element.getBoundingClientRect();

			const centerX =
				rect.left + rect.width / 2;

			const centerY =
				rect.top + rect.height / 2;

			const radius = Math.max(
				1,
				Math.min(
					this.options.joystickRadius,
					rect.width * 0.32
				)
			);

			let x = e.clientX - centerX;
			let y = e.clientY - centerY;

			const distance = Math.hypot(x, y);

			if (distance > radius) {
				x *= radius / distance;
				y *= radius / distance;
			}

			const nx = deadzone(
				x / radius,
				this.options.joystickDeadzone
			);

			const ny = deadzone(
				y / radius,
				this.options.joystickDeadzone
			);

			this.touch.steer = nx;

			this.touch.moveX = nx;
			this.touch.moveY = -ny;

			this.touch.joystickActive = true;

			this.joystickKnob.style.transform =
				`translate(calc(-50% + ${x}px), ` +
				`calc(-50% + ${y}px))`;
		};

		const start = (e) => {
			if (!this.enabled) return;

			if (this.joystickPointer !== null) {
				return;
			}

			e.preventDefault();
			e.stopPropagation();

			this.joystickPointer = e.pointerId;

			try {
				element.setPointerCapture(e.pointerId);
			} catch {}

			update(e);
			this._vibrate(8);
		};

		const end = (e) => {
			if (
				this.joystickPointer !== e.pointerId
			) {
				return;
			}

			this.joystickPointer = null;

			this.touch.steer = 0;
			this.touch.moveX = 0;
			this.touch.moveY = 0;
			this.touch.joystickActive = false;

			this.joystickKnob.style.transform =
				'translate(-50%, -50%)';
		};

		this._listen(
			element,
			'pointerdown',
			start
		);

		this._listen(
			element,
			'pointermove',
			update
		);

		this._listen(element, 'pointerup', end);
		this._listen(element, 'pointercancel', end);
		this._listen(element, 'lostpointercapture', end);
	}

	/**
	 * Mobile buttons support simultaneous touches.
	 */
	_bindMobileButton(button) {
		const axis = button.dataset.axis;
		const key = button.dataset.key;
		const holdKey = button.dataset.holdKey;

		const value = Number(
			button.dataset.value || 1
		);

		const start = (e) => {
			if (!this.enabled) return;

			e.preventDefault();
			e.stopPropagation();

			if (this.activePointers.has(e.pointerId)) {
				return;
			}

			try {
				button.setPointerCapture(e.pointerId);
			} catch {}

			this.activePointers.set(e.pointerId, {
				button,
				axis,
				value,
				holdKey,
			});

			button.classList.add('wj-held');

			if (holdKey) {
				this._virtualKey(holdKey, true);
			}

			if (axis) {
				this._refreshTouchAxes();
			}

			if (key) {
				this._pulse(key);
			} else {
				this._vibrate(8);
			}
		};

		const end = (e) => {
			const pointer =
				this.activePointers.get(e.pointerId);

			if (!pointer) return;

			this.activePointers.delete(e.pointerId);

			const remaining = [
				...this.activePointers.values(),
			];

			if (
				!remaining.some(
					(p) => p.button === button
				)
			) {
				button.classList.remove('wj-held');
			}

			if (
				holdKey &&
				!remaining.some(
					(p) => p.holdKey === holdKey
				)
			) {
				this._virtualKey(holdKey, false);
			}

			this._refreshTouchAxes();
		};

		this._listen(button, 'pointerdown', start);
		this._listen(button, 'pointerup', end);
		this._listen(button, 'pointercancel', end);
		this._listen(button, 'lostpointercapture', end);

		// Allow keyboard activation of discrete buttons.
		this._listen(button, 'click', (e) => {
			if (e.detail === 0 && key) {
				this._pulse(key);
			}
		});
	}

	_refreshTouchAxes() {
		const axes = [
			'accel',
			'brake',
			'inching',
			'lift',
			'tilt',
			'sideShift',
		];

		for (const axis of axes) {
			let value = 0;

			for (const pointer of
				this.activePointers.values()) {

				if (pointer.axis === axis) {
					value += pointer.value;
				}
			}

			const minimum = [
				'accel',
				'brake',
				'inching',
			].includes(axis) ? 0 : -1;

			this.touch[axis] = clamp(
				value,
				minimum,
				1
			);
		}
	}

	/**
	 * Read all input sources for the current frame.
	 *
	 * Output remains compatible with the existing
	 * forklift simulator game loop.
	 */
	poll(dt = 1 / 60) {
		dt = clamp(finite(dt), 0, 0.1);

		const active =
			this.enabled &&
			!this.disposed &&
			!document.hidden &&
			document.hasFocus();

		const pad = active
			? this._pad()
			: createPadState();

		const kb = (positive, negative) =>
			(this.down(...positive) ? 1 : 0) -
			(this.down(...negative) ? 1 : 0);

		const toward = (
			value,
			target,
			up,
			down
		) => {
			const speed =
				target > value ? up : down;

			const difference = target - value;

			return clamp(
				value +
					Math.sign(difference) *
					Math.min(
						Math.abs(difference),
						dt * speed
					),
				0,
				1
			);
		};

		const r = this.ramp;

		const accelKey =
			active &&
			this.down('KeyW', 'ArrowUp');

		const brakeKey =
			active &&
			this.down(
				'KeyS',
				'ArrowDown',
				'Space'
			);

		const inchKey =
			active &&
			this.down('KeyQ');

		const accelTarget = Math.max(
			accelKey ? 1 : 0,
			pad.rt,
			active ? this.touch.accel : 0
		);

		const brakeTarget = Math.max(
			brakeKey ? 1 : 0,
			pad.lt,
			active ? this.touch.brake : 0
		);

		const inchTarget = Math.max(
			inchKey ? 1 : 0,
			pad.lb ? 1 : 0,
			active ? this.touch.inching : 0
		);

		r.accel = toward(
			r.accel,
			accelTarget,
			this.down('ShiftLeft', 'ShiftRight')
				? 4
				: 2.4,
			6
		);

		r.brake = toward(
			r.brake,
			brakeTarget,
			8,
			8
		);

		r.inching = toward(
			r.inching,
			inchTarget,
			4,
			6
		);

		// Brake overrides throttle.
		const brake = Math.max(
			r.brake,
			brakeTarget
		);

		const accelerator =
			brake > 0.05
				? 0
				: r.accel;

		const touch = this.touch;

		const seated = this.mode === 'seated';

		const steerRate = kb(
			['KeyA', 'ArrowLeft'],
			['KeyD', 'ArrowRight']
		);

		let steerAbs = null;

		if (Math.abs(pad.lx) > 0) {
			steerAbs = -pad.lx;
		} else if (touch.joystickActive) {
			steerAbs = -touch.steer;
		}

		const moveForward =
			kb(
				['KeyW', 'ArrowUp'],
				['KeyS', 'ArrowDown']
			) ||
			-pad.ly ||
			touch.moveY;

		const moveStrafe =
			kb(
				['KeyD', 'ArrowRight'],
				['KeyA', 'ArrowLeft']
			) ||
			pad.lx ||
			touch.moveX;

		const out = {
			accelerator: active ? accelerator : 0,

			brake: active ? brake : 0,

			inching: active ? r.inching : 0,

			steerRate: active ? steerRate : 0,

			steerAbs: active ? steerAbs : null,

			lift: active
				? (
					kb(
						['KeyI', 'PageUp'],
						['KeyK', 'PageDown']
					) ||
					(!pad.lookMode ? -pad.ry : 0) ||
					touch.lift
				)
				: 0,

			tilt: active
				? (
					kb(['KeyJ'], ['KeyL']) ||
					(!pad.lookMode ? -pad.rx : 0) ||
					touch.tilt
				)
				: 0,

			sideShift: active
				? (
					kb(['KeyO'], ['KeyU']) ||
					(
						(pad.dRight ? 1 : 0) -
						(pad.dLeft ? 1 : 0)
					) ||
					touch.sideShift
				)
				: 0,

			horn: active && (
				this.down('KeyH') ||
				pad.x ||
				touch.horn
			),

			lookBack: active && (
				this.down('KeyV') ||
				pad.r3 ||
				touch.lookBack
			),

			moveForward: active
				? clamp(moveForward, -1, 1)
				: 0,

			moveStrafe: active
				? clamp(moveStrafe, -1, 1)
				: 0,

			run: active && (
				this.down(
					'ShiftLeft',
					'ShiftRight'
				) ||
				pad.l3 ||
				touch.run
			),

			lookDX: active
				? clamp(
					this.mouseDX +
					pad.lookX * dt * 900 +
					touch.lookX,
					-300,
					300
				)
				: 0,

			lookDY: active
				? clamp(
					this.mouseDY +
					pad.lookY * dt * 600 +
					touch.lookY,
					-300,
					300
				)
				: 0,

			pressed: active
				? [
					...new Set([
						...this.pressed,
						...pad.pressed,
					]),
				]
				: [],

			released: [
				...new Set([
					...this.released,
					...pad.released,
				]),
			],

			padConnected: pad.connected,

			// Additional optional metadata.
			mobile: this.isMobile,
			inputMode: this.mode,
			seated,
			touchActive:
				this.activePointers.size > 0 ||
				touch.joystickActive,
		};

		this.mouseDX = 0;
		this.mouseDY = 0;

		this.touch.lookX = 0;
		this.touch.lookY = 0;

		this.pressed = [];
		this.released = [];

		return out;
	}

	/**
	 * Standard gamepad support.
	 */
	_pad() {
		const none = createPadState();

		let pads;

		try {
			pads = navigator.getGamepads?.() || [];
		} catch {
			return none;
		}

		const available = Array.from(pads)
			.filter((p) => p?.connected);

		const p =
			available.find(
				(p) => p.index === this.padIndex
			) ||
			available[0];

		if (!p) {
			none.released = PAD_BUTTONS.filter(
				(_, index) => this.padPrev[index]
			);

			this.padPrev = [];
			this.padIndex = null;
			this.padReady = false;

			return none;
		}

		if (this.padIndex !== p.index) {
			this.padIndex = p.index;
			this.padPrev = [];
			this.padReady = false;
		}

		const b = (index) => {
			const button = p.buttons[index];

			if (!button) return 0;

			return clamp(
				Math.max(
					finite(button.value),
					button.pressed ? 1 : 0
				),
				0,
				1
			);
		};

		const dz = (value) =>
			deadzone(
				value,
				this.options.gamepadDeadzone
			);

		const lx = dz(p.axes[0] || 0);
		const ly = dz(p.axes[1] || 0);
		const rx = dz(p.axes[2] || 0);
		const ry = dz(p.axes[3] || 0);

		// Require neutral controls after reconnect or reset.
		if (!this.padReady) {
			const neutral =
				Math.abs(lx) < 0.01 &&
				Math.abs(ly) < 0.01 &&
				Math.abs(rx) < 0.01 &&
				Math.abs(ry) < 0.01 &&
				PAD_BUTTONS.every(
					(_, i) => b(i) < 0.1
				);

			if (!neutral) {
				return {
					...none,
					connected: true,
				};
			}

			this.padReady = true;
		}

		const pressed = [];
		const released = [];

		PAD_BUTTONS.forEach((name, index) => {
			const now = b(index) > 0.5;
			const previous =
				Boolean(this.padPrev[index]);

			if (now && !previous) {
				pressed.push(name);
			}

			if (!now && previous) {
				released.push(name);
			}

			this.padPrev[index] = now;
		});

		const lookMode =
			this.mode === 'foot' ||
			b(5) > 0.5;

		return {
			connected: true,

			lt: b(6),
			rt: b(7),

			lb: b(4) > 0.5,

			x: b(2) > 0.5,

			r3: b(11) > 0.5,
			l3: b(10) > 0.5,

			dLeft: b(14) > 0.5,
			dRight: b(15) > 0.5,

			lx,
			ly,
			rx,
			ry,

			lookMode,

			lookX: lookMode ? rx : 0,
			lookY: lookMode ? ry : 0,

			pressed,
			released,
		};
	}

	/**
	 * Self-contained responsive mobile styling.
	 */
	_injectMobileStyles() {
		if (this.mobileStyle) return;

		const style = document.createElement('style');

		style.textContent = `
			.wj-mobile-controls {
				--wj-yellow: #facc15;
				--wj-dark: rgba(12, 16, 22, .88);
				--wj-border: rgba(255, 255, 255, .22);

				position: fixed;
				inset: 0;
				z-index: 100;
				pointer-events: none;

				font-family: Inter, system-ui, sans-serif;
				color: white;

				user-select: none;
				-webkit-user-select: none;
				-webkit-touch-callout: none;
				-webkit-tap-highlight-color: transparent;
			}

			.wj-mobile-controls[hidden] {
				display: none !important;
			}

			.wj-mobile-controls button {
				appearance: none;
				-webkit-appearance: none;

				display: flex;
				align-items: center;
				justify-content: center;

				min-width: 44px;
				min-height: 44px;

				padding: 7px 10px;

				border: 1px solid var(--wj-border);
				border-radius: 11px;

				background: var(--wj-dark);
				color: #fff;

				font-size: 10px;
				font-weight: 800;
				letter-spacing: .35px;

				pointer-events: auto;
				touch-action: none;

				box-shadow: 0 3px 12px rgba(0,0,0,.2);

				transition:
					background .1s,
					transform .1s,
					border-color .1s;
			}

			.wj-mobile-controls button.wj-held {
				transform: scale(.94);
				background: #facc15;
				color: #111827;
				border-color: #fde047;
			}

			.wj-mobile-controls button.wj-active {
				background: #facc15;
				color: #111827;
				border-color: #fde047;
			}

			.wj-top-controls {
				position: absolute;

				top: calc(
					8px + env(safe-area-inset-top, 0px)
				);

				right: calc(
					12px + env(safe-area-inset-right, 0px)
				);

				display: flex;
				gap: 6px;
			}

			.wj-left-controls {
				position: absolute;

				left: calc(
					12px + env(safe-area-inset-left, 0px)
				);

				bottom: calc(
					12px + env(safe-area-inset-bottom, 0px)
				);

				display: flex;
				flex-direction: column;
				align-items: center;
				gap: 7px;
			}

			.wj-right-controls {
				position: absolute;

				right: calc(
					12px + env(safe-area-inset-right, 0px)
				);

				bottom: calc(
					12px + env(safe-area-inset-bottom, 0px)
				);

				display: flex;
				flex-direction: column;
				align-items: stretch;
				gap: 7px;
			}

			.wj-direction,
			.wj-mini-row,
			.wj-pedals {
				display: flex;
				gap: 5px;
			}

			.wj-direction button {
				font-size: 15px;
				width: 44px;
			}

			.wj-joystick {
				position: relative;

				width: clamp(108px, 28vh, 148px);
				height: clamp(108px, 28vh, 148px);

				border-radius: 50%;
				border: 2px solid var(--wj-border);

				background: rgba(15, 23, 42, .55);

				pointer-events: auto;
				touch-action: none;

				box-shadow:
					inset 0 0 24px rgba(0,0,0,.35),
					0 4px 16px rgba(0,0,0,.2);
			}

			.wj-joystick-ring {
				position: absolute;
				inset: 13%;
				border: 1px dashed rgba(255,255,255,.18);
				border-radius: 50%;
				pointer-events: none;
			}

			.wj-joystick-knob {
				position: absolute;
				top: 50%;
				left: 50%;

				width: 43%;
				height: 43%;

				transform: translate(-50%, -50%);

				border: 2px solid #facc15;
				border-radius: 50%;

				background: linear-gradient(
					145deg,
					#4b5563,
					#111827
				);

				box-shadow: 0 4px 12px rgba(0,0,0,.5);

				pointer-events: none;
				will-change: transform;
			}

			.wj-arrow {
				position: absolute;
				font-size: 10px;
				color: rgba(255,255,255,.6);
				pointer-events: none;
			}

			.wj-up {
				top: 5px;
				left: 50%;
				transform: translateX(-50%);
			}

			.wj-down {
				bottom: 5px;
				left: 50%;
				transform: translateX(-50%);
			}

			.wj-left {
				left: 5px;
				top: 50%;
				transform: translateY(-50%);
			}

			.wj-right {
				right: 5px;
				top: 50%;
				transform: translateY(-50%);
			}

			.wj-hydraulics {
				display: grid;
				grid-template-columns: repeat(2, 1fr);
				gap: 5px;
			}

			.wj-hydraulics button {
				min-width: 76px;
			}

			.wj-pedals button {
				flex: 1;
				min-height: 58px;
				font-size: 13px;
			}

			.wj-mobile-controls .wj-gas {
				background: #facc15;
				border-color: #fde047;
				color: #111827;
			}

			.wj-mobile-controls .wj-brake {
				background: #991b1b;
				border-color: #ef4444;
				color: #fff;
			}

			.wj-mobile-controls .wj-brake.wj-held {
				background: #ef4444;
				color: white;
			}

			.wj-mobile-controls .wj-gas.wj-held {
				background: #fde047;
			}

			.wj-mobile-controls .wj-use {
				background: #1d4ed8;
				border-color: #60a5fa;
				min-height: 44px;
				font-size: 12px;
			}

			.wj-mobile-controls[data-mode="seated"]
			.wj-foot {
				display: none !important;
			}

			.wj-mobile-controls[data-mode="foot"]
			.wj-seated {
				display: none !important;
			}

			.wj-foot-actions {
				display: flex;
				justify-content: flex-end;
			}

			.wj-portrait-tip {
				display: none;
				position: absolute;
				top: calc(
					65px + env(safe-area-inset-top, 0px)
				);
				left: 50%;
				transform: translateX(-50%);

				background: rgba(0,0,0,.65);
				border-radius: 20px;
				padding: 8px 12px;

				font-size: 10px;
				white-space: nowrap;
			}

			@media (orientation: portrait) {
				.wj-portrait-tip {
					display: block;
				}

				.wj-left-controls {
					left: 8px;
				}

				.wj-right-controls {
					right: 8px;
				}

				.wj-mini-row {
					flex-wrap: wrap;
					max-width: 180px;
					justify-content: center;
				}

				.wj-joystick {
					width: 112px;
					height: 112px;
				}

				.wj-hydraulics button {
					min-width: 64px;
				}
			}

			@media (orientation: landscape)
				and (max-height: 420px) {

				.wj-left-controls,
				.wj-right-controls {
					gap: 4px;
				}

				.wj-hydraulics {
					grid-template-columns: repeat(3, 1fr);
				}

				.wj-hydraulics button {
					min-width: 60px;
				}

				.wj-pedals button {
					min-height: 48px;
				}
			}

			@media (prefers-reduced-motion: reduce) {
				.wj-mobile-controls button {
					transition: none;
				}
			}
		`;

		document.head.appendChild(style);

		this.mobileStyle = style;
	}
}
