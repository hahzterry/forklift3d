
// ============================================================
// WAREHOUSE JOBZ SIMULATOR
// src/game.js
// Mobile-first 3D warehouse gaming controller
// ============================================================

import * as THREE from 'three';

import DepartmentSelect from './ui/department-select.js';

import Opportunities from './ui/opportunities.js';

import { Leaderboard } from './ui/leaderboard.js';

import {
    supabaseEnabled,
} from './services/supabase.js';

import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Sky } from 'three/addons/objects/Sky.js';

import { AssetLibrary } from './render/assets.js';

import {
	dressWarehouse,
	drumLoadGeometry,
} from './render/dressing.js';

import { Sim } from './sim/world.js';
import { Fleet } from './sim/fleet.js';

import {
	record,
	outcome,
} from './sim/replay.js';

import { WarehouseView } from './render/warehouse.js';

import {
	buildForklift,
	poseForklift,
	poseLpg,
} from './render/forkliftMesh.js';

import {
	PalletsView,
	buildCylinder,
	buildPerson,
	posePerson,
} from './render/props.js';

import { Input } from './input.js';
import { Hud } from './ui/hud.js';
import { AudioEngine } from './audio.js';

import {
	keypair,
	sign,
} from './pq/record.js';

// ============================================================
// CONFIGURATION
// ============================================================

const BRAND = 'Warehouse Jobz Simulator';

const STATS_KEY = 'wj-forklift-stats-v1';

const SEATED_CAMS = [
	'cab',
	'chase',
	'fork',
	'orbit',
];

const FOOT_CAMS = [
	'foot-fp',
	'foot-tp',
	'drone',
];

const CAM_LABEL = {
	cab: 'Cab',
	chase: 'Chase',
	fork: 'Fork Camera',
	orbit: 'Orbit',
	'foot-fp': 'First Person',
	'foot-tp': 'Third Person',
	drone: 'Overhead',
};

const QUALITY_LEVELS = [
	'low',
	'medium',
	'high',
];

const DIRECTION_LABELS = {
	F: 'forward',
	N: 'neutral',
	R: 'reverse',
};

const clamp = (value, min, max) =>
	Math.max(min, Math.min(max, value));

// ============================================================
// GAME CONTROLLER
// ============================================================

export class Game {
	constructor(container, opts = {}) {
		if (!container) {
			throw new Error(
				'Warehouse Jobz Simulator requires a game container.'
			);
		}

		this.container = container;

		this.opts = {
			seed: 1,
			embedded: false,
			fleet: 0,
			...opts,
		};

		this.mobile =
			matchMedia('(any-pointer: coarse)').matches ||
			navigator.maxTouchPoints > 0;

		this.quality =
			opts.quality ||
			(this.mobile ? 'low' : 'medium');

		if (!QUALITY_LEVELS.includes(this.quality)) {
			this.quality = 'low';
		}

		this.autoQuality = !opts.quality;

		this.camMode = 'foot-fp';

		this.headYaw = 0;
		this.headPitch = -0.05;

		this.lookBack = false;

		this.paused = true;
		this.reported = false;

		this.mode = 'preview';

		this.listeners = new Set();

		this.time = 0;

		this._slowTime = 0;
		this._runToken = 0;
		this._disposed = false;
		this._starting = false;
		this._cleanups = [];

		this._hudElapsed = 0;
		this._hudUpdated = false;

		this._lastCtl = null;
		this._cranking = false;

		this._inputActive = null;
		this._direction = null;
		this._orbitInit = false;

		this.stats = this._readStats();
	}

	// ========================================================
	// EVENTS
	// ========================================================

	on(fn) {
		this.listeners.add(fn);

		return () => {
			this.listeners.delete(fn);
		};
	}

	_emit(event) {
		for (const fn of this.listeners) {
			try {
				fn(event);
			} catch (err) {
				console.error(
					'Warehouse Jobz event error:',
					err
				);
			}
		}
	}

	_listen(target, type, fn, options) {
		target.addEventListener(type, fn, options);

		this._cleanups.push(() => {
			target.removeEventListener(
				type,
				fn,
				options
			);
		});
	}

	// ========================================================
	// INITIALIZATION
	// ========================================================

	async start() {
		const c = this.container;

		c.classList.add('fs-root');

		this.renderer = new THREE.WebGLRenderer({
			antialias: this.quality !== 'low',
			powerPreference: 'high-performance',
		});

		this.renderer.setPixelRatio(
			this._pixelRatio()
		);

		this.renderer.outputColorSpace =
			THREE.SRGBColorSpace;

		this.renderer.toneMapping =
			THREE.ACESFilmicToneMapping;

		this.renderer.toneMappingExposure = 1.15;

		this.renderer.shadowMap.enabled =
			this.quality !== 'low';

		this.renderer.shadowMap.type =
			THREE.PCFShadowMap;

		c.appendChild(this.renderer.domElement);

		this.renderer.domElement.className =
			'fs-canvas';

		this.renderer.domElement.tabIndex = 0;

		this.renderer.domElement.style.touchAction =
			'none';

		this.renderer.domElement.setAttribute(
			'aria-label',
			'Warehouse Jobz Simulator 3D game'
		);

		this.scene = new THREE.Scene();

		this.camera = new THREE.PerspectiveCamera(
			72,
			1,
			0.05,
			900
		);

		const pmrem = new THREE.PMREMGenerator(
			this.renderer
		);

		const room = new RoomEnvironment();

		this._environmentTarget =
			pmrem.fromScene(room, 0.04);

		this.scene.environment =
			this._environmentTarget.texture;

		this.scene.environmentIntensity = 0.55;

		room.dispose?.();
		pmrem.dispose();

		const loading =
			document.getElementById('loading');

		this.lib = new AssetLibrary(
			this.renderer,
			(progress) => {
				if (loading) {
					loading.textContent =
						`Loading Warehouse Jobz Simulator… ${
							Math.round(progress * 100)
						}%`;
				}
			}
		);

		await this.lib.loadAll();

		if (this._disposed) return this;

		if (this.lib.env) {
			this.scene.environment = this.lib.env;
			this.scene.environmentIntensity = 0.85;
		}

		this._lights();
		this._sky();

		this.audio = new AudioEngine();

		this.input = new Input(
			this.renderer.domElement,
			{
				mode: 'foot',
				mobileControls: true,
				forceMobile: false,
				haptics: true,
				lookSensitivity: 1.15,
				gamepadDeadzone: 0.12,
				joystickDeadzone: 0.08,
				joystickRadius: 48,
			}
		);

		this.hud = new Hud(c, {
			embedded: this.opts.embedded,

			onStart: (mode) => {
				this.newRun(mode).catch(
					(err) => this._runError(err)
				);
			},

			onResume: () => this.resume(),

			onSetting: (key, value) => {
				this.setting(key, value);
			},

			onCamera: () => {
				this.cycleCamera();
			},
		});

		// ====================================================
        // RECRUITMENT & JOB OPPORTUNITIES
        // ====================================================

        this.opportunities = new Opportunities(c, {

            onOpen: () => {

                if (!this.paused) {
                    this.pause();
                }

                this._neutralize();
                this._syncInput();

                if (document.pointerLockElement) {
                    document.exitPointerLock?.();
                }
            },

            onClose: () => {
                this._syncInput();
            }
        });

        // ====================================================
        // GLOBAL LEADERBOARD & SKILLS PASSPORT
        // ====================================================

        this.leaderboard = new Leaderboard(c, {

            onOpen: () => {

                if (!this.paused) {
                    this.pause();
                }

                this._neutralize();
                this._syncInput();

                if (document.pointerLockElement) {
                    document.exitPointerLock?.();
                }
            },

            onClose: () => {
                this._syncInput();
            },

            onRecruiterDashboard: () => {

                this.leaderboard.close?.();

                this.opportunities.open('recruiter');
            },

            onCandidateDashboard: () => {

                this.leaderboard.close?.();

                this.opportunities.open('candidate');
            }
        });

		this._listen(
			this.renderer.domElement,
			'click',
			() => {
				this.audio.start();

				if (
					!this.paused &&
					!this.mobile &&
					!this.orbit
				) {
					this.input.requestLock();
				}
			}
		);

		this._listen(
			window,
			'pointerdown',
			() => this.audio.start(),
			{ once: true }
		);

		this._listen(
			window,
			'resize',
			() => this.resize()
		);

		this._listen(
			window,
			'blur',
			() => {
				if (!this.paused) {
					this.pause();
				}
			}
		);

		this._listen(
			document,
			'visibilitychange',
			() => {
				if (
					document.hidden &&
					!this.paused
				) {
					this.pause();
				}
			}
		);

		this._listen(
			this.renderer.domElement,
			'webglcontextlost',
			(e) => {
				e.preventDefault();

				this.pause();

				this.hud.toast(
					'Graphics interrupted. Resume after recovery or reload.',
					'warn',
					8
				);
			}
		);

		this._listen(
			this.renderer.domElement,
			'webglcontextrestored',
			() => this.resize()
		);

		const menuButton =
			this.hud.top?.querySelector(
				'.fs-menu-btn'
			);

		if (menuButton) {
			menuButton.onclick = () => this.pause();
		}

		this._brandMenu();
		this._installMobileActions();

		if (typeof ResizeObserver !== 'undefined') {
			this._observer = new ResizeObserver(
				() => this.resize()
			);

			this._observer.observe(c);
		}

		this._setupPost();

		this.resize();

		await this.newRun('preview');

        this._brandMenu();

		this.paused = true;

		this._syncInput();

		this.clock = new THREE.Timer();

		this.clock.connect?.(document);

		this.renderer.setAnimationLoop(
			() => this.frame()
		);
		        const params = new URLSearchParams(location.search);

        const route = location.pathname.match(
            /^\/player\/([a-z0-9-]+)\/?$/i
        );

        const dashboard = params.get('dashboard');

        if (
            params.get('recruitment') === 'success' ||
            dashboard === 'recruiter'
        ) {

            this.opportunities.open('recruiter');

        } else if (dashboard === 'candidate') {

            this.opportunities.open('candidate');

        } else if (params.get('recruit')) {

            this.leaderboard.openPlayer(
                params.get('recruit')
            );

        } else if (route) {

            this.leaderboard.openPlayer(route[1]);

        } else if (location.pathname === '/leaderboard') {

            this.leaderboard.open();

			 }

        // Launch only after an intentional play action.
        if (!this.opts.embedded) {
            this._listen(document, 'click', (event) => {
                if (!(event.target instanceof Element)) return;
                const button = event.target.closest('a[href="#game"], [data-wj-play]');
                if (!button || event.defaultPrevented || this._disposed || this._starting) return;
                if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
                if (this.leaderboard?.isOpen || this.opportunities?.isOpen ||
                    this.departmentSelect?.isOpen || this.departmentSelect?.activeDepartment) return;
                event.preventDefault();
                this.container.scrollIntoView({ behavior: 'auto', block: 'start' });
                this.openDepartments(button.dataset.department || null);
            });
        }

        return this;

    }

	_pixelRatio() {
		const limit =
			this.quality === 'high'
				? 2
				: this.quality === 'medium'
					? 1.5
					: 1;

		return Math.min(
			window.devicePixelRatio || 1,
			limit
		);
	}

	// ========================================================
	// NEW GAME / SHIFT
	// ========================================================

	async newRun(mode) {
		if (
			!['preview', 'shift', 'free'].includes(mode) ||
			this._disposed
		) {
			return;
		}

		if (this.departmentSelect?.activeDepartment) {
            this.departmentSelect.activeDepartment.dispose();
            this.departmentSelect.activeDepartment = null;
        }

        if (this.departmentSelect?.isOpen) {
            this.departmentSelect.close({
                notify: false
            });
        }

        this.activeDepartmentId = 'forklift';

        const token = ++this._runToken;

		this._starting = true;
		this.paused = true;

		this._neutralize();
		this._syncInput();

		const settings = {
			...(this.simSettings || {}),
		};

		if (mode === 'free') {
			settings.startFuel = 1;
		}

		const sim = await Sim.create({
			seed: this.opts.seed,
			settings,
		});

		if (
			token !== this._runToken ||
			this._disposed
		) {
			return;
		}

		this.mode = mode;

		this.recorder = null;
		this.lastCert = null;

		this._lastCtl = null;
		this._cranking = false;
		this.lookBack = false;

		this._starting = false;
		this.reported = false;

		this._hudUpdated = false;
		this._hudElapsed = 0;

		this._direction = null;

		if (mode === 'free') {
			this.recorder = record(sim);

			sim.applyFreeMode();

			const entry =
				sim.playerTruck.entryPointWorld();

			sim.operator.body.setTranslation(
				{
					x: entry.x - 0.6,
					y: 1,
					z: entry.z - 0.4,
				},
				true
			);

			sim.operator.yaw =
				sim.playerTruck.yaw + Math.PI / 2;
		}

		if (this.opts.fleet > 0) {
			new Fleet(sim, {
				count: Math.min(
					6,
					this.opts.fleet
				),
			});
		}

		this._setSim(sim);

		if (
			mode === 'shift' ||
			mode === 'free'
		) {
			if (
				!this.recorder ||
				this.recorder !== sim.recorder
			) {
				this.recorder = record(sim);
			}

			this.paused = false;

			this.hud.hideMenu();

			this._syncInput();

			if (!this.mobile) {
				this.input.requestLock();
			}

			this.hud.toast(
				mode === 'shift'
					? 'Clock in! Gear up at the PPE station and complete your shift.'
					: 'Free Drive. Find FL-1 and climb into the forklift.',
				'info',
				6
			);
		}

		this._syncInput();

		this._emit({
			type: 'run',
			mode,
		});
	}

	// ========================================================
	// WAREHOUSE ENVIRONMENT
	// ========================================================

	_setSim(sim) {
		if (this.world) {
			this.scene.remove(this.world);
		}

		this.sim = sim;

		this.world = new THREE.Group();

		this.scene.add(this.world);

		const warehouse = new WarehouseView(
			this.world,
			sim.layout
		);

		this.warehouse = warehouse;

		if (this.lib) {
			dressWarehouse(
				warehouse,
				this.lib,
				sim.layout
			);
		}

		this.trucks = new Map();

		for (const truck of sim.trucks.values()) {
			this._addTruckView(truck);
		}

		const snapshots = [
			...sim.pallets.values(),
		].map((pallet) =>
			this._palletSnap(pallet)
		);

		this.pallets = new PalletsView(
			this.world,
			snapshots
		);

		const drums =
			this.lib &&
			drumLoadGeometry(this.lib);

		if (drums) {
			this.pallets.setLoadGeometry(
				'drums',
				drums
			);
		}

		this.avatar = buildPerson();

		this.world.add(this.avatar);

		this.peds = sim.pedestrians.map(() => {
			const person = buildPerson({
				vest: 0xff8a00,
				shirt: 0x4a4a4a,
			});

			this.world.add(person);

			return person;
		});

		const cylinder = () =>
			(
				this.lib &&
				this.lib.instance(
					'small_lpg_tank',
					{ height: 0.72 }
				)
			) ||
			buildCylinder();

		this.carried = cylinder();

		this.carried.visible = false;

		this.world.add(this.carried);

		this.cageCyl = [];

		for (let i = 0; i < 8; i++) {
			const cy = cylinder();

			this.world.add(cy);

			this.cageCyl.push(cy);
		}

		this.camMode = 'foot-fp';

		this.hud.setCamera(
			CAM_LABEL[this.camMode]
		);

		this.orbit?.dispose();

		this.orbit = null;
		this._orbitInit = false;
	}

	_addTruckView(truck) {
		const parts = buildForklift(
			truck.spec,
			{
				autonomous: truck.autonomous,
				label: truck.id,
				lib: this.lib,
			}
		);

		this.world.add(parts.root);

		this.trucks.set(truck.id, parts);

		return parts;
	}

	_palletSnap(pallet) {
		const translation =
			pallet.body.translation();

		const rotation =
			pallet.body.rotation();

		return {
			id: pallet.id,

			position: [
				translation.x,
				translation.y,
				translation.z,
			],

			rotation: [
				rotation.x,
				rotation.y,
				rotation.z,
				rotation.w,
			],

			load: pallet.load,

			sleeping:
				pallet.body.isSleeping(),
		};
	}

	// ========================================================
	// LIGHTING
	// ========================================================

	_lights() {
		const hemi = new THREE.HemisphereLight(
			0xeef2f7,
			0x6a655c,
			1.1
		);

		this.scene.add(hemi);

		const sun = new THREE.DirectionalLight(
			0xfff2e0,
			2.2
		);

		sun.position.set(30, 60, 20);

		sun.castShadow = true;

		const shadowSize =
			this.quality === 'high'
				? 4096
				: 2048;

		sun.shadow.mapSize.set(
			shadowSize,
			shadowSize
		);

		sun.shadow.camera.left = -30;
		sun.shadow.camera.right = 30;
		sun.shadow.camera.top = 30;
		sun.shadow.camera.bottom = -30;

		sun.shadow.camera.near = 1;
		sun.shadow.camera.far = 140;

		sun.shadow.bias = -0.0004;
		sun.shadow.normalBias = 0.03;
		sun.shadow.radius = 3;

		this.scene.add(sun);
		this.scene.add(sun.target);

		this.sun = sun;

		const fill = new THREE.DirectionalLight(
			0xfff6ea,
			0.6
		);

		fill.position.set(0, 50, 0);

		this.scene.add(fill);

		this.workLight = new THREE.SpotLight(
			0xfff4dd,
			0,
			22,
			0.6,
			0.5,
			1.4
		);

		this.scene.add(this.workLight);
		this.scene.add(this.workLight.target);
	}

	_sky() {
		const sky = new Sky();

		sky.scale.setScalar(800);

		const uniforms = sky.material.uniforms;

		uniforms.turbidity.value = 4;
		uniforms.rayleigh.value = 1.2;
		uniforms.mieCoefficient.value = 0.005;
		uniforms.mieDirectionalG.value = 0.8;

		uniforms.sunPosition.value
			.set(30, 60, 20)
			.normalize();

		this.scene.add(sky);

		this.scene.fog = new THREE.Fog(
			0xcfd6dd,
			120,
			600
		);
	}

	// ========================================================
	// GRAPHICS / POST PROCESSING
	// ========================================================

	_setupPost() {
		if (this.composer) {
			for (const pass of this.composer.passes) {
				pass.dispose?.();
			}

			this.composer.dispose();
		}

		this.composer = null;
		this.aoPass = null;
		this.bloom = null;

		if (this.quality === 'low') {
			return;
		}

		const composer = new EffectComposer(
			this.renderer
		);

		composer.addPass(
			new RenderPass(
				this.scene,
				this.camera
			)
		);

		if (this.quality === 'high') {
			const ao = new GTAOPass(
				this.scene,
				this.camera,
				512,
				512
			);

			ao.output =
				GTAOPass.OUTPUT.Default;

			ao.blendIntensity = 0.9;

			ao.updateGtaoMaterial({
				radius: 0.45,
				distanceExponent: 1.4,
				thickness: 1.2,
				scale: 1,
				samples: 12,
			});

			composer.addPass(ao);

			this.aoPass = ao;
		}

		this.bloom = new UnrealBloomPass(
			new THREE.Vector2(512, 512),
			0.28,
			0.45,
			1.6
		);

		composer.addPass(this.bloom);

		composer.addPass(new OutputPass());

		composer.addPass(new SMAAPass());

		this.composer = composer;
	}

	resize() {
		if (
			!this.renderer ||
			!this.camera ||
			this._disposed
		) {
			return;
		}

		const width = Math.max(
			1,
			this.container.clientWidth ||
			window.innerWidth
		);

		const height = Math.max(
			1,
			this.container.clientHeight ||
			window.innerHeight
		);

		this.renderer.setSize(width, height);

		if (this.composer) {
			this.composer.setSize(width, height);
		}

		this.camera.aspect = width / height;

		this.camera.updateProjectionMatrix();
	}

	setting(key, value) {
		this.simSettings = {
			...(this.simSettings || {}),
			[key]: value,
		};

		if (
			this.sim &&
			key in this.sim.settings
		) {
			this.sim.settings[key] = value;
		}

		if (
			key === 'quality' &&
			QUALITY_LEVELS.includes(value)
		) {
			this.autoQuality = false;

			this.quality = value;

			this.renderer.shadowMap.enabled =
				value !== 'low';

			this.renderer.setPixelRatio(
				this._pixelRatio()
			);

			this._setupPost();

			this.resize();
		}
	}

	_updatePerformance(raw, dt) {
		if (
			!this.autoQuality ||
			this.paused ||
			this.quality === 'low'
		) {
			return;
		}

		this._slowTime =
			raw > 0.045
				? this._slowTime + dt
				: Math.max(
					0,
					this._slowTime - dt
				);

		if (this._slowTime > 3) {
			const nextQuality =
				this.quality === 'high'
					? 'medium'
					: 'low';

			this.setting(
				'quality',
				nextQuality
			);

			this.autoQuality = true;
			this._slowTime = 0;

			this._emit({
				type: 'quality-adjusted',
				quality: nextQuality,
			});
		}
	}

	// ========================================================
	// PAUSE / RESUME
	// ========================================================

	pause() {
		if (
			this._starting ||
			this.reported ||
			this.mode === 'preview'
		) {
			return;
		}

		this.paused = true;

		this._neutralize();
		this._syncInput();

		this.hud.showMenu('pause');

		this._brandMenu();

		if (document.pointerLockElement) {
			document.exitPointerLock?.();
		}

		this._emit({
			type: 'pause',
		});
	}

	resume() {
		if (
			this._starting ||
			this.reported ||
			this.mode === 'preview' ||
            this.departmentSelect?.isOpen ||
            this.departmentSelect?.activeDepartment ||
            this.leaderboard?.isOpen ||
            this.opportunities?.isOpen

		) {
			return;
		}

		this.paused = false;

		this._syncInput();

		this.hud.hideMenu();

		if (!this.mobile && !this.orbit) {
			this.input.requestLock();
		}

		this._emit({
			type: 'resume',
		});
	}

	_neutralize() {
		this.input?.reset?.();

		this.sim?.setWalk({
			forward: 0,
			strafe: 0,
			run: false,
		});

		const truck =
			this.sim?.operator?.truck;

		if (truck) {
			this.sim.setControls(
				truck.id,
				{
					accelerator: 0,
					brake: 0,
					inching: 0,
					lift: 0,
					tilt: 0,
					sideShift: 0,
					horn: false,
					steerMode: 'rate',
					steer: 0,
				}
			);

			if (this._cranking) {
				this.sim.command(
					'key',
					{ position: 'on' }
				);
			}
		}

		this._cranking = false;
		this._lastCtl = null;
		this.lookBack = false;
	}

	// ========================================================
	// MOBILE INPUT SYNCHRONIZATION
	// ========================================================

	_syncInput() {
		if (!this.input) return;

		const operator =
			this.sim?.operator;

		const active =
			!this.paused &&
			!this._starting &&
			!this.reported &&
            !this.leaderboard?.isOpen &&
            !this.opportunities?.isOpen &&
            !this.departmentSelect?.isOpen &&
            !this.departmentSelect?.activeDepartment;
			

		const seated =
			operator?.state === 'seated';

		this.input.setMode?.(
			seated
				? 'seated'
				: 'foot'
		);

		const direction =
			DIRECTION_LABELS[
				operator?.truck?.direction
			];

		if (
			direction &&
			direction !== this._direction
		) {
			this.input.setDirection?.(
				direction
			);

			this._direction = direction;
		}

		if (active !== this._inputActive) {
			this.input.setEnabled?.(active);

			this._inputActive = active;
		}

		if (
			this._mobileActions &&
			!active
		) {
			this._mobileActions.hidden = true;
		}
	}

	// ========================================================
	// CAMERA SYSTEM
	// ========================================================

	cycleCamera() {
		if (!this.sim) return;

		const operator = this.sim.operator;

		const cameras =
			operator.state === 'foot'
				? FOOT_CAMS
				: SEATED_CAMS;

		const index =
			cameras.indexOf(this.camMode);

		this.camMode =
			cameras[
				(index + 1) % cameras.length
			];

		if (this.camMode === 'orbit') {
			if (document.pointerLockElement) {
				document.exitPointerLock?.();
			}

			this._orbitInit = false;

			this.orbit?.dispose();

			this.orbit = new OrbitControls(
				this.camera,
				this.renderer.domElement
			);

			this.orbit.enableDamping = true;

			this.orbit.maxPolarAngle =
				Math.PI * 0.49;
		} else if (this.orbit) {
			this.orbit.dispose();
			this.orbit = null;
		}

		this.hud.setCamera(
			CAM_LABEL[this.camMode]
		);

		this._emit({
			type: 'camera',
			mode: this.camMode,
		});
	}

	// ========================================================
	// MAIN GAME LOOP
	// ========================================================

	frame() {
		if (
			this._disposed ||
			!this.sim ||
			document.hidden
		) {
			return;
		}

		this.clock.update();

		const raw =
			this.clock.getDelta();

		const dt = Math.min(
			0.05,
			Math.max(0, raw)
		);

		if (
			this.hud.menuOpen &&
			!this.paused
		) {
			this.pause();
		}

		this._syncInput();

		// Suspend the forklift simulation while another
        // department is active.

        if (
			this.departmentSelect?.isOpen ||
            this.departmentSelect?.activeDepartment ||
            this.leaderboard?.isOpen ||
            this.opportunities?.isOpen
        ) {
            return;
        }

        this._updatePerformance(raw, dt);

		this.time += dt;

		const sim = this.sim;

		const input = this.input.poll(dt);

		if (!this.paused) {
			this._applyInput(input, dt);

			if (!this.paused) {
				sim.advance(dt);
			}
		} else if (this.mode === 'preview') {
			sim.advance(dt);
		}

		for (const event of sim.drainEvents()) {
			this._onEvent(event);
		}

		this._render(dt);
	}

	// ========================================================
	// GAMEPLAY INPUT
	// ========================================================

	_applyInput(input, dt) {
		const sim = this.sim;

		const operator = sim.operator;

		const truck = operator.truck;

		for (const key of input.pressed) {
			if (key === 'Escape') {
				return this.pause();
			}

			if (key === 'F1') {
				this.hud.toggleHelp();
			}

			if (key === 'Tab') {
				this.hud.toggleTasks();
			}

			if (
				key === 'KeyC' ||
				key === 'PadBack'
			) {
				this.cycleCamera();
			}
		}

		const sensitivity = 0.0022;

		// ----------------------------------------------------
		// WALKING MODE
		// ----------------------------------------------------

		if (operator.state === 'foot') {
			sim.setWalk({
				forward: input.moveForward,
				strafe: input.moveStrafe,
				run: input.run,
			});

			if (
				this.camMode === 'foot-fp' ||
				this.camMode === 'foot-tp'
			) {
				const yaw =
					operator.yaw -
					input.lookDX * sensitivity;

				const pitch = clamp(
					operator.pitch -
					input.lookDY * sensitivity,
					-1.4,
					1.3
				);

				sim.setLook(yaw, pitch);
			}

			for (const key of input.pressed) {
				const number =
					key.startsWith('Digit')
						? Number(key.slice(5))
						: 0;

				if (
					key === 'KeyE' ||
					key === 'PadA'
				) {
					this._interact(0);
				} else if (
					number >= 1 &&
					number <= 9
				) {
					this._interact(number - 1);
				}

				if (operator.state !== 'foot') {
					break;
				}
			}
		}

		// ----------------------------------------------------
		// FORKLIFT DRIVING MODE
		// ----------------------------------------------------

		else if (
			operator.state === 'seated' &&
			truck
		) {
			sim.setWalk({
				forward: 0,
				strafe: 0,
				run: false,
			});

			const controls = {
				accelerator: input.accelerator,
				brake: input.brake,
				inching: input.inching,
				lift: input.lift,
				tilt: input.tilt,
				sideShift: input.sideShift,
				horn: input.horn,
			};

			if (input.steerAbs !== null) {
				Object.assign(controls, {
					steerMode: 'absolute',
					steer: input.steerAbs,
				});
			} else {
				Object.assign(controls, {
					steerMode: 'rate',
					steer: input.steerRate,
				});
			}

			const previous =
				this._lastCtl || {};

			const difference = {};

			for (
				const key of Object.keys(controls)
			) {
				if (
					previous[key] !== controls[key]
				) {
					difference[key] = controls[key];
				}
			}

			if (
				Object.keys(difference).length
			) {
				sim.setControls(
					truck.id,
					difference
				);
			}

			this._lastCtl = {
				...controls,
			};

			if (this.camMode === 'cab') {
				this.headYaw = clamp(
					this.headYaw -
					input.lookDX * sensitivity,
					-2.6,
					2.6
				);

				this.headPitch = clamp(
					this.headPitch -
					input.lookDY * sensitivity,
					-1,
					0.9
				);
			}

			this.lookBack = input.lookBack;

			for (const key of input.pressed) {
				if (
					key === 'KeyB' ||
					key === 'PadY'
				) {
					sim.command('seatbelt');
				}

				else if (
					key === 'KeyP' ||
					key === 'PadB'
				) {
					sim.command('parking-brake');
				}

				else if (
					key === 'KeyG' ||
					key === 'PadRB'
				) {
					sim.command('lights');
				}

				else if (
					key === 'KeyF' ||
					key === 'PadUp'
				) {
					sim.command(
						'direction',
						{ direction: 'F' }
					);
				}

				else if (
					key === 'KeyR' ||
					key === 'PadDown'
				) {
					sim.command(
						'direction',
						{ direction: 'R' }
					);
				}

				else if (
					key === 'KeyN' ||
					key === 'PadL3'
				) {
					sim.command(
						'direction',
						{ direction: 'N' }
					);
				}

				else if (
					key === 'KeyE' ||
					key === 'PadA'
				) {
					const result =
						sim.command('dismount');

					if (result.ok) {
						this.camMode = 'foot-fp';

						this.hud.setCamera(
							CAM_LABEL[this.camMode]
						);

						this._lastCtl = null;

						this.orbit?.dispose();
						this.orbit = null;

						this._syncInput();

						break;
					}
				}

				else if (
					key === 'KeyT' ||
					key === 'PadStart'
				) {
					if (truck.key === 'off') {
						sim.command(
							'key',
							{ position: 'on' }
						);
					}

					else if (
						truck.engine === 'running'
					) {
						sim.command(
							'key',
							{ position: 'off' }
						);
					}

					else {
						sim.command(
							'key',
							{ position: 'start' }
						);

						this._cranking = true;
					}
				}
			}

			for (const key of input.released) {
				if (
					(
						key === 'KeyT' ||
						key === 'PadStart'
					) &&
					this._cranking
				) {
					sim.command(
						'key',
						{ position: 'on' }
					);

					this._cranking = false;
				}
			}
		}

		void dt;
	}

	// ========================================================
	// WAREHOUSE INTERACTIONS
	// ========================================================

	_interact(index) {
		if (
			!this.sim ||
			this.paused
		) {
			return;
		}

		const items =
			this.sim.interactables();

		const item = items[index];

		if (!item) return;

		const result =
			this.sim.command(
				'interact',
				{ id: item.id }
			);

		if (
			result.ok &&
			item.id.startsWith('mount:')
		) {
			this.camMode =
				this.mobile
					? 'chase'
					: 'cab';

			this._lastCtl = null;

			this._syncInput();

			this.headYaw = 0;
			this.headPitch = -0.08;

			this.hud.setCamera(
				CAM_LABEL[this.camMode]
			);
		}
	}

	// ========================================================
	// MOBILE ACTION BUTTONS
	// ========================================================

	_installMobileActions() {
		if (!this.mobile) return;

		const element =
			document.createElement('div');

		element.setAttribute(
			'aria-label',
			'Nearby warehouse actions'
		);

		element.style.cssText = `
			position: absolute;
			top: 22%;
			left: 50%;
			transform: translateX(-50%);
			width: min(46%, 260px);
			max-height: 40%;
			overflow: auto;
			z-index: 101;
			overscroll-behavior: contain;
		`;

		element.hidden = true;

		this.container.appendChild(element);

		this._mobileActions = element;

		this._listen(
			element,
			'click',
			(event) => {
				const button =
					event.target.closest(
						'button[data-id]'
					);

				if (
					!button ||
					this.paused ||
					this.sim.operator.state !== 'foot'
				) {
					return;
				}

				const index =
					this.sim.interactables()
						.findIndex(
							(item) =>
								item.id === button.dataset.id
						);

				if (index >= 0) {
					this._interact(index);
				}
			}
		);
	}

	_updateMobileActions() {
		const element =
			this._mobileActions;

		if (!element) return;

		const items =
			!this.paused &&
			this.sim.operator.state === 'foot'
				? this.sim.interactables().slice(0, 9)
				: [];

		element.hidden = !items.length;

		const key = JSON.stringify(
			items.map(
				(item) => [
					item.id,
					item.label,
				]
			)
		);

		if (key === this._actionKey) {
			return;
		}

		this._actionKey = key;

		element.replaceChildren(
			...items.map((item) => {
				const button =
					document.createElement('button');

				button.type = 'button';

				button.dataset.id = item.id;

				button.textContent = item.label;

				button.style.cssText = `
					display: block;
					width: 100%;
					min-height: 44px;
					margin: 3px 0;
					padding: 8px 12px;
					background: #111827;
					color: #ffffff;
					border: 1px solid #facc15;
					border-radius: 8px;
					font: 600 12px system-ui;
					touch-action: manipulation;
					cursor: pointer;
				`;

				return button;
			})
		);
	}

	// ========================================================
	// GAME EVENTS / NOTIFICATIONS
	// ========================================================

	_onEvent(event) {
		this.audio.event(event);

		this._emit(event);

		if (
			event.type === 'message' &&
			event.message
		) {
			this.hud.toast(
				event.message,
				event.ok === false
					? 'warn'
					: 'info'
			);
		}

		else if (
			event.type === 'violation'
		) {
			this.hud.toast(
				`${event.label} (−${event.points}) · ${event.ref}`,
				'bad',
				6
			);
		}

		else if (
			event.type === 'objective'
		) {
			this.hud.toast(
				`✓ ${event.title}`,
				'good',
				5
			);
		}

		else if (
			event.type === 'tipover'
		) {
			this.hud.toast(
				event.seatbelt
					? 'TIP-OVER. Seatbelt protection recorded.'
					: 'TIP-OVER. Seatbelt safety violation recorded.',
				'bad',
				10
			);
		}

		else if (
			event.type === 'engine-stop' &&
			event.reason === 'fuel'
		) {
			this.hud.toast(
				'Engine stalled: fuel line is empty.',
				'warn'
			);
		}

		if (
			event.type === 'objective' &&
			event.id === 'park' &&
			!this.reported
		) {
			queueMicrotask(() => { if (!this._disposed && !this.reported && this.sim.tasks.done?.has('park')) this._finishShift(); });
		}
	}

	// ========================================================
	// SHIFT RESULTS / SIGNED REPLAYS
	// ========================================================

	_finishShift() {
		if (this.reported) return;

		this.reported = true;

		let certificate = null;

		try {
			const replay =
				this.recorder
					? this.recorder.toJSON(
						this.sim.tick
					)
					: null;

			if (replay) {
				const runRecord = {
					...replay,
					outcome: outcome(this.sim),
					client: 'web',
				};

				let seed = null;

				try {
					seed = localStorage.getItem(
						'fs-device-key'
					);
				} catch {
					// Storage may be unavailable.
				}

				const keys = keypair(
					seed || undefined
				);

				try {
					if (!seed) {
						localStorage.setItem(
							'fs-device-key',
							keys.seed
						);
					}
				} catch {
					// Storage may be unavailable.
				}

				certificate = sign(
					runRecord,
					keys,
					'device'
				);
			}
		} catch (error) {
			console.warn(
				'Replay signing failed:',
				error
			);
		}

		this.lastCert = certificate;

		this.paused = true;

		this._neutralize();
		this._syncInput();

		if (document.pointerLockElement) {
			document.exitPointerLock?.();
		}

		this.hud.showReport(
			this.sim.snapshot({
				pallets: false,
			}),
			certificate
		);

		this._addResults();
		this._brandMenu();

		this._emit({
			type: 'shift-complete',
			score: this.sim.safety.score,
			cert: certificate,
		});
	}

	// ========================================================
	// PLAYER STATISTICS
	// ========================================================

	_readStats() {
		try {
			const saved = JSON.parse(
				localStorage.getItem(STATS_KEY) ||
				'{}'
			);

			return {
				completed: Math.max(
					0,
					Number(saved.completed) || 0
				),

				best:
					Number.isFinite(saved.best)
						? saved.best
						: null,
			};
		} catch {
			return {
				completed: 0,
				best: null,
			};
		}
	}

	_saveStats() {
		try {
			localStorage.setItem(
				STATS_KEY,
				JSON.stringify(this.stats)
			);
		} catch {
			// Local storage unavailable.
		}
	}

	_addResults() {
		const score =
			this.sim.safety.score;

		if (
			this.mode === 'shift' &&
			Number.isFinite(score)
		) {
			this.stats.completed++;

			this.stats.best = Math.max(
				this.stats.best ?? score,
				score
			);

			this._saveStats();
		}

		const card =
			this.hud.menu?.querySelector(
				'.fs-card'
			);

		if (!card) return;

		const previous =
			card.querySelector(
				'.wj-shift-results'
			);

		previous?.remove();

		const results =
			document.createElement('div');

		results.className =
			'wj-shift-results';

		results.style.cssText = `
			margin-top: 18px;
			padding: 16px;
			background: #111827;
			border: 1px solid #facc15;
			border-radius: 14px;
			text-align: center;
		`;

		const heading =
			document.createElement('h2');

		heading.textContent = 'SHIFT COMPLETE';

		heading.style.cssText = `
			margin: 0 0 10px;
			color: #facc15;
			font-weight: 900;
			letter-spacing: 1px;
		`;

		const scoreDisplay =
			document.createElement('div');

		scoreDisplay.textContent =
			String(score);

		scoreDisplay.style.cssText = `
			font-size: 48px;
			font-weight: 900;
			color: #ffffff;
		`;

		const summary =
			document.createElement('p');

		summary.textContent =
			`Personal best: ${
				this.stats.best ?? '—'
			} · Completed shifts: ${
				this.stats.completed
			}`;

		const share =
			document.createElement('button');

		share.type = 'button';

		share.className =
			'fs-btn fs-primary';

		share.textContent =
			'SHARE MY SCORE';

		share.style.cssText = `
			width: 100%;
			min-height: 48px;
			margin-top: 12px;
			background: #facc15;
			color: #111827;
			border: 0;
			border-radius: 10px;
			font-weight: 900;
			cursor: pointer;
		`;

		share.onclick = async () => {
			const text =
				`I scored ${score} in Warehouse Jobz Simulator. Think you can beat my shift?`;

			const url = new URL(
				location.pathname,
				location.origin
			).href;

			try {
				if (navigator.share) {
					await navigator.share({
						title: BRAND,
						text,
						url,
					});
				}

				else if (navigator.clipboard) {
					await navigator.clipboard.writeText(
						`${text} ${url}`
					);

					share.textContent = 'LINK COPIED!';
				}

				else {
					this.hud.toast(
						'Copy the game address to share your score.',
						'info'
					);
				}
			} catch (error) {
				if (error.name !== 'AbortError') {
					this.hud.toast(
						'Sharing is unavailable.',
						'warn'
					);
				}
			}
		};

        const ranked = document.createElement('button');
        ranked.className = 'fs-btn fs-primary fs-full';
        ranked.textContent = 'SAVE RANKED SHIFT';
        const run = {
            score, certificate: this.lastCert,
            ...this.sim.tasks.snapshot(),
            violations: this.sim.safety.violations.length,
            mode: this.mode,
        };
        ranked.onclick = () => this.leaderboard.openSubmission(run);
        ranked.disabled = !supabaseEnabled || run.mode !== 'shift' || !run.certificate;

		const disclaimer =
			document.createElement('p');

		disclaimer.textContent =
			'Simulation score only. Not a professional forklift certification.';

		disclaimer.style.cssText = `
			font-size: 11px;
			color: #9ca3af;
			margin-bottom: 0;
		`;

		results.append(
			heading,
			scoreDisplay,
			summary,
			share,
            ranked,
			disclaimer
		);

		card.appendChild(results);
	}

	// ========================================================
	// RENDERING
	// ========================================================

	_render(dt) {
		const sim = this.sim;

		const snapshot = sim.snapshot({
			pallets: false,
		});

		const operator = snapshot.operator;

		// ----------------------------------------------------
		// FORKLIFTS
		// ----------------------------------------------------

		for (const truck of snapshot.trucks) {
			let parts =
				this.trucks.get(truck.id);

			if (!parts) {
				parts = this._addTruckView(
					sim.trucks.get(truck.id)
				);
			}

			poseForklift(
				parts,
				truck,
				this.time
			);

			const mount =
				snapshot.lpg.mounts[truck.id];

			poseLpg(
				parts,
				mount,
				mount &&
				snapshot.lpg.cylinders.find(
					(cylinder) =>
						cylinder.id === mount.cylinderId
				)
			);
		}

		// ----------------------------------------------------
		// PALLETS
		// ----------------------------------------------------

		const awake = [];

		for (
			const pallet of sim.pallets.values()
		) {
			if (!pallet.body.isSleeping()) {
				awake.push(
					this._palletSnap(pallet)
				);
			}
		}

		this.pallets.update(awake);

		this.warehouse.update(snapshot);

		// ----------------------------------------------------
		// PLAYER AVATAR
		// ----------------------------------------------------

		const showAvatar =
			!(
				this.camMode === 'foot-fp' ||
				this.camMode === 'cab'
			);

		this.avatar.visible =
			showAvatar &&
			operator.state !== 'mounting' &&
			operator.state !== 'dismounting';

		if (operator.state === 'seated') {
			const truck =
				sim.trucks.get(operator.truck);

			if (truck) {
				const position = truck.toWorld({
					x: -0.92,
					y: 0.62,
					z: 0,
				});

				this.avatar.position.set(
					position.x,
					position.y,
					position.z
				);

				this.avatar.rotation.set(
					0,
					truck.yaw,
					0
				);

				posePerson(
					this.avatar,
					{ seated: true }
				);
			}
		} else {
			this.avatar.position.set(
				operator.position[0],
				operator.position[1],
				operator.position[2]
			);

			this.avatar.rotation.set(
				0,
				operator.yaw,
				0
			);

			posePerson(
				this.avatar,
				{
					walkPhase: operator.walkPhase,
					speed: operator.speed,
					carrying: !!operator.carrying,
				}
			);
		}

		// ----------------------------------------------------
		// WAREHOUSE PEDESTRIANS
		// ----------------------------------------------------

		snapshot.pedestrians.forEach(
			(person, index) => {
				const model = this.peds[index];

				if (!model) return;

				model.position.set(
					person.position[0],
					0,
					person.position[2]
				);

				model.rotation.set(
					0,
					person.yaw,
					0
				);

				posePerson(
					model,
					{
						walkPhase: this.time * 1.7,
						speed: person.walking
							? 1.1
							: 0,
					}
				);
			}
		);

		// ----------------------------------------------------
		// CARRIED LPG CYLINDER
		// ----------------------------------------------------

		this.carried.visible =
			!!(
				operator.carrying &&
				operator.carrying.kind === 'cylinder'
			);

		if (this.carried.visible) {
			const forward = {
				x: Math.cos(operator.yaw),
				z: -Math.sin(operator.yaw),
			};

			this.carried.position.set(
				operator.position[0] +
					forward.x * 0.45,

				operator.position[1] + 0.85,

				operator.position[2] +
					forward.z * 0.45
			);

			this.carried.rotation.set(
				0,
				operator.yaw,
				Math.PI / 2
			);
		}

		// ----------------------------------------------------
		// LPG STORAGE CAGE
		// ----------------------------------------------------

		const cage =
			sim.layout.propaneCage;

		let cylinderIndex = 0;

		const place = (items, y) => {
			items.forEach((id, index) => {
				const cylinder =
					this.cageCyl[cylinderIndex++];

				if (!cylinder) return;

				cylinder.visible = !!id;

				cylinder.position.set(
					cage.x -
						cage.width / 2 +
						0.35 +
						index * 0.5,

					y,

					cage.z
				);

				cylinder.rotation.set(
					0,
					index * 0.7,
					0
				);
			});
		};

		place(snapshot.lpg.cage.full, 0.98);

		place(snapshot.lpg.cage.empty, 0.05);

		for (
			;
			cylinderIndex < this.cageCyl.length;
			cylinderIndex++
		) {
			this.cageCyl[
				cylinderIndex
			].visible = false;
		}

		// ----------------------------------------------------
		// CAMERA
		// ----------------------------------------------------

		this._camera(dt, snapshot);

		const focus = this.camera.position;

		this.sun.position.set(
			focus.x + 30,
			60,
			focus.z + 20
		);

		this.sun.target.position.set(
			focus.x,
			0,
			focus.z
		);

		// ----------------------------------------------------
		// FORKLIFT WORK LIGHTS
		// ----------------------------------------------------

		const playerTruckSnapshot =
			snapshot.trucks.find(
				(truck) =>
					truck.id === sim.playerTruckId
			);

		const playerTruck =
			sim.playerTruck;

		if (playerTruckSnapshot && playerTruck) {
			if (playerTruckSnapshot.lights) {
				const origin =
					playerTruck.toWorld({
						x: -0.1,
						y: 2,
						z: 0,
					});

				const target =
					playerTruck.toWorld({
						x: 6,
						y: 0,
						z: 0,
					});

				this.workLight.position.set(
					origin.x,
					origin.y,
					origin.z
				);

				this.workLight.target.position.set(
					target.x,
					target.y,
					target.z
				);

				this.workLight.intensity = 60;
			} else {
				this.workLight.intensity = 0;
			}

			// ------------------------------------------------
			// ENGINE AUDIO
			// ------------------------------------------------

			const ear = operator.eye;

			const distance = Math.hypot(
				playerTruckSnapshot.position[0] -
					ear[0],

				playerTruckSnapshot.position[2] -
					ear[2]
			);

			this.audio.update(
				{
					...playerTruckSnapshot,
					controls: playerTruck.controls,
				},
				dt,
				{
					listenerDist:
						operator.state === 'seated'
							? 0
							: distance,
				}
			);
		}

		// ----------------------------------------------------
		// OPTIMIZED HUD UPDATES
		// ----------------------------------------------------

		this._hudElapsed += dt;

		if (
			this._hudElapsed >= 0.1 ||
			!this._hudUpdated
		) {
			this._hudElapsed = 0;
			this._hudUpdated = true;

			this.hud.update(
				{
					...snapshot,

					interactables:
						operator.state === 'foot'
							? sim.interactables().map(
								(item) => ({
									id: item.id,
									label: item.label,
								})
							)
							: [],
				},
				{
					truck: playerTruckSnapshot,
					seated:
						operator.state === 'seated',

					onFoot:
						operator.state === 'foot',

					camMode: this.camMode,
				}
			);

			this._updateMobileActions();
		}

		// ----------------------------------------------------
		// FINAL RENDER
		// ----------------------------------------------------

		if (this.composer) {
			this.composer.render(dt);
		} else {
			this.renderer.render(
				this.scene,
				this.camera
			);
		}
	}

	// ========================================================
	// CAMERA RENDERING
	// ========================================================

	_camera(dt, snapshot) {
		const camera = this.camera;

		const sim = this.sim;

		const operator = snapshot.operator;

		const truck =
			operator.truck
				? sim.trucks.get(operator.truck)
				: sim.playerTruck;

		const smoothing =
			1 - Math.exp(-dt * 6);

		const eye = operator.eye;

		// Cinematic menu background.

		if (
			this.mode === 'preview' &&
			this.paused
		) {
			const angle =
				2.3 + this.time * 0.04;

			camera.position.set(
				29 + Math.cos(angle) * 7.5,
				3.6,
				15.5 + Math.sin(angle) * 6.5
			);

			camera.lookAt(
				31,
				1.1,
				17.5
			);

			return;
		}

		// Entering and exiting the forklift.

		if (
			operator.state === 'mounting' ||
			operator.state === 'dismounting'
		) {
			camera.position.set(
				eye[0],
				eye[1],
				eye[2]
			);

			camera.rotation.set(
				-0.1,
				truck.yaw - Math.PI / 2,
				0,
				'YXZ'
			);

			return;
		}

		switch (this.camMode) {
			// ------------------------------------------------
			// FIRST PERSON WALKING
			// ------------------------------------------------

			case 'foot-fp': {
				camera.position.set(
					eye[0],
					eye[1],
					eye[2]
				);

				camera.rotation.set(
					operator.pitch,
					operator.yaw - Math.PI / 2,
					0,
					'YXZ'
				);

				break;
			}

			// ------------------------------------------------
			// THIRD PERSON WALKING
			// ------------------------------------------------

			case 'foot-tp': {
				const back = {
					x: -Math.cos(operator.yaw),
					z: Math.sin(operator.yaw),
				};

				const target =
					new THREE.Vector3(
						operator.position[0] +
							back.x * 3.2,

						operator.position[1] +
							2.1 -
							operator.pitch * 1.5,

						operator.position[2] +
							back.z * 3.2
					);

				camera.position.lerp(
					target,
					smoothing
				);

				camera.lookAt(
					operator.position[0],
					operator.position[1] + 1.4,
					operator.position[2]
				);

				break;
			}

			// ------------------------------------------------
			// OVERHEAD CAMERA
			// ------------------------------------------------

			case 'drone': {
				const target =
					new THREE.Vector3(
						operator.position[0] - 6,
						18,
						operator.position[2] + 8
					);

				camera.position.lerp(
					target,
					smoothing * 0.5
				);

				camera.lookAt(
					operator.position[0],
					0,
					operator.position[2]
				);

				break;
			}

			// ------------------------------------------------
			// FORKLIFT CAB
			// ------------------------------------------------

			case 'cab': {
				const look =
					this.lookBack
						? Math.PI
						: this.headYaw;

				camera.position.set(
					eye[0],
					eye[1],
					eye[2]
				);

				camera.rotation.set(
					this.headPitch,
					truck.yaw -
						Math.PI / 2 +
						look,
					0,
					'YXZ'
				);

				break;
			}

			// ------------------------------------------------
			// MOBILE CHASE CAMERA
			// ------------------------------------------------

			case 'chase': {
				const behind =
					truck.toWorld({
						x: -7.5,
						y: 3.8,
						z: 0,
					});

				camera.position.lerp(
					new THREE.Vector3(
						behind.x,
						behind.y,
						behind.z
					),
					smoothing
				);

				const ahead =
					truck.toWorld({
						x: 2.5,
						y: 1.2,
						z: 0,
					});

				camera.lookAt(
					ahead.x,
					ahead.y,
					ahead.z
				);

				break;
			}

			// ------------------------------------------------
			// PRECISION FORK CAMERA
			// ------------------------------------------------

			case 'fork': {
				const parts =
					this.trucks.get(truck.id);

				if (!parts?.forkCam) break;

				const position =
					new THREE.Vector3();

				parts.forkCam.getWorldPosition(
					position
				);

				camera.position.copy(position);

				const quaternion =
					new THREE.Quaternion();

				parts.forkCam.getWorldQuaternion(
					quaternion
				);

				camera.quaternion
					.copy(quaternion)
					.multiply(
						new THREE.Quaternion()
							.setFromEuler(
								new THREE.Euler(
									0,
									-Math.PI / 2,
									0
								)
							)
					);

				camera.rotateX(-0.12);

				break;
			}

			// ------------------------------------------------
			// ORBIT CAMERA
			// ------------------------------------------------

			case 'orbit': {
				const position =
					truck.body.translation();

				if (this.orbit) {
					this.orbit.target.set(
						position.x,
						position.y + 1.2,
						position.z
					);

					if (!this._orbitInit) {
						camera.position.set(
							position.x + 6,
							position.y + 4,
							position.z + 6
						);

						this._orbitInit = true;
					}

					this.orbit.update();
				}

				break;
			}

			default:
				break;
		}
	}

	// ========================================================
	// WAREHOUSE JOBZ BRANDING
	// ========================================================

	openDepartments(departmentId = null) {
        if (
            this._disposed ||
            this._starting
        ) {
            return;
        }

        if (!this.departmentSelect) {
            this.departmentSelect = new DepartmentSelect({

                onOpen: () => {
                    if (!this.paused) {
                        this.pause();
                    }

                    this._neutralize();

                    this._syncInput();

                    if (document.pointerLockElement) {
                        document.exitPointerLock?.();
                    }
                },

                onClose: () => {
                    this._syncInput();
                },

                onForklift: async (mode) => {
                    this.activeDepartmentId = 'forklift';

                    try {
                        await this.newRun(mode);
                    } catch (error) {
                        this._runError(error);
                    }
                },

                onLeaderboard: () => {
                    this.leaderboard.open();
                },

                onProfile: () => {
                    this.leaderboard.openAccount();
                },

                onComplete: (result) => {
                    this.lastDepartmentResult = result;

                    try {
                        localStorage.setItem(
                            'wj-last-department-result-v1',
                            JSON.stringify(result)
                        );
                    } catch (error) {
                        console.warn(
                            'Local result storage unavailable',
                            error
                        );
                    }

                    this._emit({
                        type: 'department-complete',
                        result
                    });
                }
            });
        }

        this.departmentSelect.open(departmentId);
    }

    _brandMenu() {
		const title =
			this.hud.menu?.querySelector('h1');

		if (title) {
			title.textContent = BRAND;
		}

        const card = this.hud.menu?.querySelector('.fs-card');
        if (card && !card.querySelector('[data-wj-online]')) {
            const row = document.createElement('div');
            row.className = 'fs-row';
            row.dataset.wjOnline = 'true';
            for (const [label, action] of [
				['ALL DEPARTMENTS', () => this.openDepartments()],
                ['GLOBAL LEADERBOARD', () => this.leaderboard.open()],
                ['MY PLAYER PROFILE', () => this.leaderboard.openAccount()],
                ['MY JOB OPPORTUNITIES', () => this.opportunities.open('candidate')],
                ['RECRUITER DASHBOARD', () => this.opportunities.open('recruiter')],
            ]) {
                const b = document.createElement('button');
                b.type = 'button'; b.className = 'fs-btn';
                b.textContent = label; b.onclick = action; row.append(b);
            }
            card.append(row);
        }

		const quality =
			this.hud.menu?.querySelector(
				'[data-s="quality"]'
			);

		if (quality) {
			quality.value = this.quality;
		}
	}

	// ========================================================
	// ERROR RECOVERY
	// ========================================================

	_runError(error) {
		console.error(
			'Warehouse Jobz Simulator error:',
			error
		);

		this._starting = false;
		this.paused = true;

		this._syncInput();

		this.hud.showMenu('start');

		this._brandMenu();

		this.hud.toast(
			'Unable to start shift. Please try again.',
			'warn',
			8
		);
	}

	// ========================================================
	// PUBLIC GAME STATE / AI AGENT INTERFACE
	// ========================================================

	get state() {
		return this.sim
			? this.sim.snapshot({
				pallets: false,
			})
			: null;
	}

	get playerStats() {
		return {
			...this.stats,
		};
	}

	get isMobile() {
		return this.mobile;
	}

	// ========================================================
	// RESOURCE CLEANUP
	// ========================================================

	dispose() {
		if (this._disposed) return;

		this._disposed = true;

		this._runToken++;

		this.renderer?.setAnimationLoop(null);

		this._observer?.disconnect();

		for (
			const cleanup of this._cleanups.splice(0)
		) {
			cleanup();
		}

		this.departmentSelect?.dispose();
        this.leaderboard?.dispose();
		this.opportunities?.dispose?.();
		this.input?.dispose();

		this.orbit?.dispose();

		this.clock?.dispose?.();

		if (this.composer) {
			for (
				const pass of this.composer.passes
			) {
				pass.dispose?.();
			}

			this.composer.dispose();
		}

		this._environmentTarget?.dispose();

		const audioContext =
			this.audio?.ctx;

		if (
			audioContext &&
			audioContext.state !== 'closed'
		) {
			audioContext.close().catch(() => {});
		}

		if (document.pointerLockElement ===
			this.renderer?.domElement) {
			document.exitPointerLock?.();
		}

		this.renderer?.dispose();

		this.listeners.clear();

		this.container.replaceChildren();
	}
}

// ============================================================
// END — WAREHOUSE JOBZ SIMULATOR
// ============================================================
