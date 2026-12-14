import { OPERATIONS } from './scenarios.js';
import { getMission, getDepartment } from './registry.js';

export class OperationsRun {
  constructor(departmentId, missionId, rng = Math.random, clock = Date.now) {
    this.department = getDepartment(departmentId);
    this.mission = getMission(departmentId, missionId);
    this.library = OPERATIONS[departmentId];

    if (!this.library || !this.mission?.available) {
      throw new Error('Unknown operations mission');
    }

    this.clock = clock;
    this.started = clock();
    this.answers = [];

    this.tasks = Array.from(
      { length: this.mission.tasks },
      (_, i) => {
        const source =
          this.library.scenarios[i % this.library.scenarios.length];

        const task = {
          ...source,
          ...(source.generate?.(rng) || {})
        };

        const choices = task.options.map((label, index) => ({
          label,
          correct: index === task.correct
        }));

        for (let j = choices.length - 1; j > 0; j--) {
          const k = Math.floor(rng() * (j + 1));
          [choices[j], choices[k]] = [choices[k], choices[j]];
        }

        return {
          ...task,
          options: choices.map(c => c.label),
          correct: choices.findIndex(c => c.correct)
        };
      }
    );
  }

  answer(index) {
    const task = this.tasks[this.answers.length];

    if (
      !task ||
      !Number.isInteger(index) ||
      index < 0 ||
      index >= task.options.length
    ) {
      return null;
    }

    const entry = {
      index,
      correct: index === task.correct,
      title: task.title
    };

    this.answers.push(entry);
    return entry;
  }

  result() {
    if (this.answers.length !== this.tasks.length) {
      return null;
    }

    const correct = this.answers.filter(a => a.correct).length;
    const accuracy = correct / this.tasks.length;

    const elapsedSeconds = Math.max(
      1,
      Math.round((this.clock() - this.started) / 1000)
    );

    const breakdown = {
      accuracy: Math.round(50 * accuracy),
      completion: 30,
      efficiency: Math.round(
        10 * accuracy *
        Math.min(1, this.mission.targetSeconds / elapsedSeconds)
      ),
      perfect: accuracy === 1 ? 10 : 0
    };

    const score = Object.values(breakdown)
      .reduce((a, b) => a + b, 0);

    return {
      departmentId: this.department.id,
      missionId: this.mission.id,
      score,
      accuracy: Math.round(accuracy * 100),
      correct,
      tasks: this.tasks.length,
      elapsedSeconds,
      breakdown,
      xp: score,
      rankedEligible: false,
      verificationStatus: 'local',
      answers: [...this.answers]
    };
  }
}

export default class OperationsDepartment {
  constructor(options) {
    this.options = options;
    this.run = new OperationsRun(
      options.departmentId,
      options.missionId
    );
    this.feedback = null;
  }

  mount(parent = document.body) {
    this.root = document.createElement('dialog');
    this.root.className = 'wj-ops';

    this.root.style.cssText = `
      width: min(760px, 94vw);
      max-height: 90dvh;
      overflow: auto;
      background: #111827;
      color: #fff;
      border: 1px solid #64748b;
      border-radius: 18px;
      padding: clamp(16px, 4vw, 32px);
      font: 16px system-ui;
      box-sizing: border-box;
    `;

    this.root.addEventListener('cancel', e => {
      e.preventDefault();
      this.exit();
    });

    parent.append(this.root);
    this.render();
    this.root.showModal();
  }

  add(tag, text, parent = this.root) {
    const el = document.createElement(tag);
    el.textContent = text;
    parent.append(el);
    return el;
  }

  button(text, fn) {
    const b = this.add('button', text);
    b.type = 'button';

    b.style.cssText = `
      display: block;
      width: 100%;
      min-height: 48px;
      margin: 10px 0;
      padding: 12px;
      border: 1px solid #64748b;
      border-radius: 10px;
      background: #25354d;
      color: white;
      font: inherit;
      cursor: pointer;
      text-align: left;
    `;

    b.onclick = fn;
    return b;
  }

  render() {
    this.root.replaceChildren();
    const r = this.run;

    this.button('← Exit to departments', () => this.exit());

    this.add('h2', r.department.name);

    this.add(
      'p',
      r.mission.name +
      ' • Target ' +
      Math.ceil(r.mission.targetSeconds / 60) +
      ' min'
    );

    if (this.finished) {
      const s = this.finished;

      this.add('h2', 'Shift complete — ' + s.score + '/100');

      this.add(
        'p',
        `${s.correct}/${s.tasks} correct • ${s.accuracy}% accuracy • ${s.elapsedSeconds}s • ${s.xp} practice XP`
      );

      this.add(
        'p',
        'Local practice result — not a verified hiring assessment.'
      );

      this.button('Play again', () => {
        this.run = new OperationsRun(
          r.department.id,
          r.mission.id
        );

        this.finished = null;
        this.feedback = null;
        this.render();
      });

      return;
    }

    const i = r.answers.length - (this.feedback ? 1 : 0);
    const task = r.tasks[i];

    this.add('p', `Task ${i + 1} of ${r.tasks.length}`);

    const progress = this.add('progress', '');
    progress.max = r.tasks.length;
    progress.value = r.answers.length;
    progress.style.width = '100%';

    this.add('h3', task.title);
    this.add('p', task.instruction);

    const facts = this.add('dl', '');

    facts.style.cssText = `
      background: #1e293b;
      padding: 16px;
      border-radius: 12px;
    `;

    for (const [k, v] of Object.entries(task.facts)) {
      this.add('dt', k, facts);

      const dd = this.add('dd', String(v), facts);
      dd.style.cssText = 'font-weight:bold;margin:0 0 10px';
    }

    task.options.forEach((label, j) => {
      const b = this.button(label, () => {
        if (this.feedback) return;

        this.feedback = r.answer(j);
        this.render();
      });

      b.disabled = !!this.feedback;
    });

    if (this.feedback) {
      this.add(
        'h3',
        this.feedback.correct
          ? 'Correct!'
          : 'Incorrect — ' + task.options[task.correct]
      );

      this.add('p', task.explanation);

      this.button('Continue →', () => {
        this.feedback = null;

        const result = r.result();

        if (result) {
          this.finished = result;

          try {
            Promise.resolve(
              this.options.onComplete?.(result)
            ).catch(console.error);
          } catch (e) {
            console.error(e);
          }
        }

        this.render();
      });
    }
  }

  exit() {
    this.dispose();
    this.options.onExit?.();
  }

  dispose() {
    this.root?.close();
    this.root?.remove();
    this.root = null;
  }
}
