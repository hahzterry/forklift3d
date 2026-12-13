// Synthesised sound, driven by sim state. No sample files to license: the LPG
// four-cylinder note follows engine rpm (firing frequency = rpm / 60 * 2), the
// pump whine follows hydraulic flow, the relief valve squeals at end of stroke,
// and the backup alarm, horn and clicks are generated on the fly.

export class AudioEngine {
	constructor() {
		this.ctx = null;
		this.enabled = true;
		this.volume = 0.7;
		this._alarmPhase = 0;
	}

	/** Must be called from a user gesture (browser autoplay policy). */
	start() {
		if (this.ctx) {
			if (this.ctx.state === 'suspended') this.ctx.resume();
			return;
		}
		const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
		if (!AC) return;
		const ctx = new AC();
		this.ctx = ctx;
		this.master = ctx.createGain();
		this.master.gain.value = this.volume;
		this.master.connect(ctx.destination);
		this.noise = this._noiseBuffer();

		// Engine: two detuned saws + square through a lowpass, plus exhaust noise.
		this.eng = ctx.createGain();
		this.eng.gain.value = 0;
		const lp = ctx.createBiquadFilter();
		lp.type = 'lowpass';
		lp.frequency.value = 400;
		lp.Q.value = 3;
		this.engLp = lp;
		this.oscA = ctx.createOscillator();
		this.oscA.type = 'sawtooth';
		this.oscB = ctx.createOscillator();
		this.oscB.type = 'square';
		this.oscC = ctx.createOscillator();
		this.oscC.type = 'sawtooth';
		const gA = ctx.createGain();
		gA.gain.value = 0.5;
		const gB = ctx.createGain();
		gB.gain.value = 0.25;
		const gC = ctx.createGain();
		gC.gain.value = 0.2;
		this.oscA.connect(gA).connect(lp);
		this.oscB.connect(gB).connect(lp);
		this.oscC.connect(gC).connect(lp);
		const exhaust = this._noiseSource();
		const bp = ctx.createBiquadFilter();
		bp.type = 'bandpass';
		bp.frequency.value = 180;
		bp.Q.value = 0.8;
		this.exhaustGain = ctx.createGain();
		this.exhaustGain.gain.value = 0.15;
		exhaust.connect(bp).connect(this.exhaustGain).connect(lp);
		lp.connect(this.eng).connect(this.master);
		for (const o of [this.oscA, this.oscB, this.oscC]) o.start();
		exhaust.start();

		// Starter motor whine.
		this.starter = ctx.createOscillator();
		this.starter.type = 'sawtooth';
		this.starterGain = ctx.createGain();
		this.starterGain.gain.value = 0;
		const sf = ctx.createBiquadFilter();
		sf.type = 'lowpass';
		sf.frequency.value = 900;
		this.starter.connect(sf).connect(this.starterGain).connect(this.master);
		this.starter.start();

		// Hydraulic pump whine and relief squeal.
		this.pump = ctx.createOscillator();
		this.pump.type = 'triangle';
		this.pumpGain = ctx.createGain();
		this.pumpGain.gain.value = 0;
		this.pump.connect(this.pumpGain).connect(this.master);
		this.pump.start();
		this.relief = ctx.createOscillator();
		this.relief.type = 'sawtooth';
		this.reliefGain = ctx.createGain();
		this.reliefGain.gain.value = 0;
		const rf = ctx.createBiquadFilter();
		rf.type = 'bandpass';
		rf.frequency.value = 1400;
		rf.Q.value = 6;
		this.relief.frequency.value = 1400;
		this.relief.connect(rf).connect(this.reliefGain).connect(this.master);
		this.relief.start();

		// Backup alarm: ~1 kHz square, gated.
		this.alarm = ctx.createOscillator();
		this.alarm.type = 'square';
		this.alarm.frequency.value = 1050;
		this.alarmGain = ctx.createGain();
		this.alarmGain.gain.value = 0;
		this.alarm.connect(this.alarmGain).connect(this.master);
		this.alarm.start();

		// Horn: two-tone.
		this.hornGain = ctx.createGain();
		this.hornGain.gain.value = 0;
		for (const f of [415, 494]) {
			const o = ctx.createOscillator();
			o.type = 'square';
			o.frequency.value = f;
			o.connect(this.hornGain);
			o.start();
		}
		const hf = ctx.createBiquadFilter();
		hf.type = 'lowpass';
		hf.frequency.value = 2200;
		this.hornGain.connect(hf).connect(this.master);

		// Warehouse room tone.
		const amb = this._noiseSource();
		const af = ctx.createBiquadFilter();
		af.type = 'lowpass';
		af.frequency.value = 220;
		const ag = ctx.createGain();
		ag.gain.value = 0.025;
		amb.connect(af).connect(ag).connect(this.master);
		amb.start();
	}

	_noiseBuffer() {
		const ctx = this.ctx;
		const len = ctx.sampleRate * 2;
		const b = ctx.createBuffer(1, len, ctx.sampleRate);
		const d = b.getChannelData(0);
		let last = 0;
		for (let i = 0; i < len; i++) {
			const w = Math.random() * 2 - 1;
			last = (last + 0.02 * w) / 1.02;
			d[i] = w * 0.6 + last * 3;
		}
		return b;
	}
	_noiseSource() {
		const s = this.ctx.createBufferSource();
		s.buffer = this.noise;
		s.loop = true;
		return s;
	}

	setVolume(v) {
		this.volume = v;
		if (this.master) this.master.gain.value = v;
	}

	/** One-shot sounds. */
	click(kind = 'click') {
		if (!this.ctx) return;
		const ctx = this.ctx;
		const t = ctx.currentTime;
		const s = this._noiseSource();
		const f = ctx.createBiquadFilter();
		const g = ctx.createGain();
		const presets = {
			click: [3500, 0.25, 0.03],
			belt: [2200, 0.5, 0.06],
			key: [5000, 0.25, 0.05],
			lever: [1200, 0.3, 0.05],
			clunk: [300, 0.9, 0.12],
			impact: [140, 1.4, 0.35],
			drop: [220, 1.2, 0.3],
			valve: [6000, 0.2, 0.4],
			hiss: [7000, 0.35, 1.4],
			door: [400, 0.4, 2.5],
		};
		const [freq, gain, dur] = presets[kind] || presets.click;
		f.type = kind === 'impact' || kind === 'drop' || kind === 'clunk' ? 'lowpass' : 'bandpass';
		f.frequency.value = freq;
		g.gain.setValueAtTime(gain, t);
		g.gain.exponentialRampToValueAtTime(0.001, t + dur);
		s.connect(f).connect(g).connect(this.master);
		s.start(t);
		s.stop(t + dur + 0.05);
	}

	chime() {
		if (!this.ctx) return;
		const t = this.ctx.currentTime;
		[660, 880].forEach((f, i) => {
			const o = this.ctx.createOscillator();
			const g = this.ctx.createGain();
			o.frequency.value = f;
			g.gain.setValueAtTime(0.0001, t + i * 0.12);
			g.gain.exponentialRampToValueAtTime(0.2, t + i * 0.12 + 0.02);
			g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.12 + 0.5);
			o.connect(g).connect(this.master);
			o.start(t + i * 0.12);
			o.stop(t + i * 0.12 + 0.6);
		});
	}

	buzz() {
		if (!this.ctx) return;
		const t = this.ctx.currentTime;
		const o = this.ctx.createOscillator();
		const g = this.ctx.createGain();
		o.type = 'square';
		o.frequency.value = 180;
		g.gain.setValueAtTime(0.12, t);
		g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
		o.connect(g).connect(this.master);
		o.start(t);
		o.stop(t + 0.4);
	}

	/** Continuous sounds from the operator's truck (or nearest truck). */
	update(truck, dt, { listenerDist = 0 } = {}) {
		if (!this.ctx || !truck) return;
		const t = this.ctx.currentTime;
		const att = 1 / (1 + listenerDist * 0.12);
		const running = truck.engine === 'running';
		const rpm = running ? truck.rpm : truck.engine === 'cranking' ? 220 : 0;
		const fire = (rpm / 60) * 2; // 4-cyl, 4-stroke
		const ramp = (param, v) => param.setTargetAtTime(v, t, 0.05);
		if (rpm > 10) {
			ramp(this.oscA.frequency, fire);
			ramp(this.oscB.frequency, fire * 0.5);
			ramp(this.oscC.frequency, fire * 2.01);
			ramp(this.engLp.frequency, 260 + rpm * 0.45);
		}
		const load = Math.min(1, (truck.controls?.accelerator || 0) * 0.7 + (truck.hydraulicFlow || 0) * 0.3);
		const sputter = truck.sputter ? 0.4 + 0.6 * Math.random() : 1;
		ramp(this.eng.gain, (running ? 0.16 + load * 0.16 : truck.engine === 'cranking' ? 0.08 : 0) * att * sputter);
		ramp(this.exhaustGain.gain, 0.1 + load * 0.25);
		ramp(this.starterGain.gain, truck.engine === 'cranking' ? 0.07 * att : 0);
		ramp(this.starter.frequency, 140 + Math.sin(t * 22) * 25);
		ramp(this.pumpGain.gain, running ? (0.012 + (truck.hydraulicFlow || 0) * 0.05) * att : 0);
		ramp(this.pump.frequency, 120 + rpm * 0.22);
		ramp(this.reliefGain.gain, truck.relief && running ? 0.07 * att : 0);
		this._alarmPhase += dt;
		const beep = truck.backupAlarm && this._alarmPhase % 1 < 0.5;
		ramp(this.alarmGain.gain, beep ? 0.06 * att : 0);
		ramp(this.hornGain.gain, truck.horn ? 0.12 * att : 0);
	}

	/** React to sim events. */
	event(e) {
		switch (e.type) {
			case 'seatbelt':
				return this.click('belt');
			case 'key':
				return this.click('key');
			case 'direction':
			case 'parking-brake':
				return this.click('lever');
			case 'engine-stop':
				return this.click('clunk');
			case 'impact':
				return this.click('impact');
			case 'pallet-drop':
				return this.click('drop');
			case 'valve':
				return this.click('valve');
			case 'lpg-spray':
				return this.click('hiss');
			case 'dock-door':
				return this.click('door');
			case 'dock-leveler':
			case 'dock-restraint':
				return this.click('clunk');
			case 'violation':
				return this.buzz();
			case 'objective':
				return this.chime();
			case 'lpg-step':
			case 'inspected':
			case 'ppe':
				return this.click('click');
			default:
		}
	}
}
