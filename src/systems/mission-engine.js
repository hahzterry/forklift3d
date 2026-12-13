/* =========================================================
   WAREHOUSE JOBZ SIMULATOR
   Shared Department Mission Engine
   src/systems/mission-engine.js
   ========================================================= */

import {
    getDepartment,
    getMission,
    getDifficulty
} from '../departments/registry.js';

import {
    OPERATIONS,
    SCENARIO_VERSION
} from '../departments/scenarios.js';

export const ENGINE_VERSION = SCENARIO_VERSION;

function randomGenerator(seed) {
    let state = seed >>> 0;

    return () => {
        state = (
            Math.imul(1664525, state) +
            1013904223
        ) >>> 0;

        return state / 4294967296;
    };
}

function element(tag, text, className) {
    const node = document.createElement(tag);

    if (text !== undefined) {
        node.textContent = String(text);
    }

    if (className) {
        node.className = className;
    }

    return node;
}

function shuffle(items, rng) {
    const result = [...items];

    for (let i = result.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));

        [result[i], result[j]] = [
            result[j],
            result[i]
        ];
    }

    return result;
}

function rank(score) {
    if (score >= 9500) return 'Warehouse Legend';
    if (score >= 9000) return 'Warehouse GOAT';
    if (score >= 8000) return 'Department Boss';
    if (score >= 7000) return 'Elite';
    if (score >= 6000) return 'Skilled';
    if (score >= 4000) return 'Rookie';

    return 'New Hire';
}

export default class MissionEngine {

    constructor(options = {}) {

        this.options = options;

        this.departmentId = options.departmentId;

        this.department = getDepartment(
            this.departmentId
        );

        this.mission = getMission(
            this.departmentId,
            options.missionId
        );

        this.operation = OPERATIONS[
            this.departmentId
        ];

        if (
            !this.department ||
            !this.mission ||
            !this.operation
        ) {
            throw new Error('Invalid department mission.');
        }

        this.seed = Number(
            options.seed ?? Date.now()
        ) >>> 0;

        this.rng = randomGenerator(this.seed);

        this.difficulty = getDifficulty(
            this.mission.difficulty
        );

        this.totalTasks = this.mission.tasks || 10;

        this.targetSeconds =
            this.mission.targetSeconds || 300;

        this.questions = this.createQuestions();

        this.index = 0;
        this.correct = 0;
        this.errors = 0;
        this.events = [];

        this.finished = false;
        this.disposed = false;
        this.answered = false;

        this.root = null;
        this.timer = null;
        this.startedAt = null;
    }

    createQuestions() {

        const templates = this.operation.scenarios;

        const questions = [];

        for (let i = 0; i < this.totalTasks; i++) {

            const template = templates[
                Math.floor(
                    this.rng() * templates.length
                )
            ];

            const generated = template.generate
                ? template.generate(this.rng)
                : template;

            const options = shuffle(
                generated.options.map(
                    (label, index) => ({
                        label,
                        correct:
                            index === generated.correct
                    })
                ),
                this.rng
            );

            questions.push({
                title: template.title,
                instruction: template.instruction,
                facts: generated.facts,
                options,
                explanation: generated.explanation
            });
        }

        return questions;
    }

    mount(parent = document.body) {

        if (this.root || this.disposed) return;

        this.injectStyles();

        this.root = element(
            'dialog',
            undefined,
            'wj-operation-game'
        );

        this.root.setAttribute(
            'aria-label',
            this.department.name
        );

        this.root.addEventListener(
            'cancel',
            event => {
                event.preventDefault();
                this.exit();
            }
        );

        parent.append(this.root);

        this.root.showModal();

        this.startedAt = performance.now();

        this.events.push({
            type: 'start',
            elapsedMs: 0
        });

        this.render();

        this.timer = setInterval(
            () => this.tick(),
            250
        );
    }

    elapsed() {

        if (this.startedAt === null) return 0;

        return Math.max(
            0,
            (performance.now() - this.startedAt) / 1000
        );
    }

    remaining() {

        return Math.max(
            0,
            Math.ceil(
                this.targetSeconds - this.elapsed()
            )
        );
    }

    tick() {

        if (this.finished || this.disposed) return;

        const clock = this.root?.querySelector(
            '[data-mission-clock]'
        );

        if (clock) {
            clock.textContent =
                `${this.remaining()}s`;
        }

        if (this.remaining() <= 0) {
            this.finish('timeout');
        }
    }

    button(label, callback, className = '') {

        const button = element(
            'button',
            label,
            `wj-op-button ${className}`
        );

        button.type = 'button';

        button.addEventListener(
            'click',
            callback
        );

        return button;
    }

    render() {

        if (!this.root || this.finished) return;

        this.root.replaceChildren();

        const shell = element(
            'main',
            undefined,
            'wj-op-shell'
        );

        const header = element(
            'header',
            undefined,
            'wj-op-header'
        );

        header.append(
            element('strong', 'WAREHOUSE JOBZ'),
            this.button('EXIT', () => this.exit())
        );

        shell.append(header);

        shell.append(
            element(
                'h1',
                `${this.department.icon} ${this.operation.title}`
            ),
            element('p', this.mission.name)
        );

        const metrics = element(
            'div',
            undefined,
            'wj-op-metrics'
        );

        const clock = element(
            'strong',
            `${this.remaining()}s`
        );

        clock.dataset.missionClock = 'true';

        metrics.append(
            element(
                'strong',
                `${this.index}/${this.totalTasks} COMPLETE`
            ),
            element(
                'strong',
                `${this.correct} CORRECT`
            ),
            clock
        );

        shell.append(metrics);

        const progress = element('progress');

        progress.max = this.totalTasks;
        progress.value = this.index;

        shell.append(progress);

        const question = this.questions[this.index];

        if (!question) {
            this.finish();
            return;
        }

        const card = element(
            'section',
            undefined,
            'wj-op-card'
        );

        card.append(
            element(
                'small',
                `TASK ${this.index + 1} OF ${this.totalTasks}`
            ),
            element('h2', question.title),
            element('p', question.instruction)
        );

        const facts = element(
            'div',
            undefined,
            'wj-op-facts'
        );

        for (const [label, value] of
            Object.entries(question.facts)) {

            const row = element(
                'div',
                undefined,
                'wj-op-fact'
            );

            row.append(
                element('span', label),
                element('strong', value)
            );

            facts.append(row);
        }

        card.append(facts);

        const answers = element(
            'div',
            undefined,
            'wj-op-answers'
        );

        question.options.forEach(
            (option, index) => {

                answers.append(
                    this.button(
                        option.label,
                        () => this.answer(index),
                        'answer'
                    )
                );
            }
        );

        card.append(answers);

        const feedback = element(
            'div',
            undefined,
            'wj-op-feedback'
        );

        feedback.setAttribute('role', 'status');

        card.append(feedback);

        shell.append(card);

        this.root.append(shell);
    }

    answer(selectedIndex) {

        if (
            this.finished ||
            this.disposed ||
            this.answered
        ) return;

        if (this.remaining() <= 0) {
            this.finish('timeout');
            return;
        }

        const question = this.questions[this.index];

        const selected =
            question.options[selectedIndex];

        if (!selected) return;

        this.answered = true;

        if (selected.correct) {
            this.correct++;
        } else {
            this.errors++;
        }

        this.events.push({
            type: 'answer',
            task: this.index,
            selectedIndex,
            correct: selected.correct,
            elapsedMs: Math.round(
                this.elapsed() * 1000
            )
        });

        const buttons = this.root.querySelectorAll(
            '.wj-op-button.answer'
        );

        buttons.forEach((button, index) => {

            button.disabled = true;

            if (question.options[index].correct) {
                button.classList.add('correct');
            }

            if (
                index === selectedIndex &&
                !selected.correct
            ) {
                button.classList.add('incorrect');
            }
        });

        const feedback = this.root.querySelector(
            '.wj-op-feedback'
        );

        feedback.append(
            element(
                'h3',
                selected.correct
                    ? '✓ CORRECT'
                    : '✕ INCORRECT',
                selected.correct
                    ? 'success'
                    : 'danger'
            ),
            element('p', question.explanation),
            this.button(
                this.index + 1 >= this.totalTasks
                    ? 'VIEW RESULTS'
                    : 'NEXT TASK',
                () => {

                    if (
                        this.finished ||
                        this.disposed
                    ) return;

                    this.index++;
                    this.answered = false;

                    if (
                        this.index >= this.totalTasks
                    ) {
                        this.finish();
                    } else {
                        this.render();
                    }
                },
                'primary'
            )
        );
    }

    finish(reason = 'completed') {

        if (this.finished || this.disposed) return;

        this.finished = true;

        clearInterval(this.timer);

        const completedTasks =
            this.correct + this.errors;

        const elapsedSeconds = Math.max(
            1,
            Math.ceil(this.elapsed())
        );

        const completion =
            completedTasks / this.totalTasks;

        const accuracy = completedTasks
            ? Math.round(
                this.correct / completedTasks * 100
            )
            : 0;

        const accuracyScore = Math.round(
            5000 * this.correct / this.totalTasks
        );

        const completionScore = Math.round(
            3000 * completion
        );

        const efficiencyScore =
            completion === 1 &&
            this.errors === 0
                ? Math.round(
                    1000 * Math.min(
                        1,
                        this.targetSeconds /
                        elapsedSeconds
                    )
                )
                : 0;

        const perfectScore =
            completion === 1 &&
            this.errors === 0
                ? 1000
                : 0;

        const competitiveScore =
            accuracyScore +
            completionScore +
            efficiencyScore +
            perfectScore;

        this.events.push({
            type: 'finish',
            reason,
            elapsedMs: Math.round(
                this.elapsed() * 1000
            )
        });

        this.result = {

            department: this.departmentId,

            missionId: this.mission.id,

            scoringVersion: ENGINE_VERSION,

            scenarioSeed: this.seed,

            difficulty: this.mission.difficulty,

            competitiveScore,

            accuracy,

            completedTasks,

            totalTasks: this.totalTasks,

            unitsProcessed: completedTasks,

            elapsedSeconds,

            errors: this.errors,

            rank: rank(competitiveScore),

            xp: Math.floor(
                competitiveScore / 10 *
                this.difficulty.multiplier
            ),

            // Practice only until server-side
            // replay verification is implemented.
            rankedEligible: false,

            verificationStatus: 'pending',

            breakdown: {
                accuracy: accuracyScore,
                completion: completionScore,
                efficiency: efficiencyScore,
                perfect: perfectScore
            },

            achievements: perfectScore
                ? ['Perfect Mission']
                : [],

            performanceMetrics: {
                correct: this.correct,
                incorrect: this.errors,
                completion: Math.round(
                    completion * 100
                ),
                tasksPerHour: Math.round(
                    completedTasks /
                    elapsedSeconds * 3600
                )
            },

            replay: {
                version: ENGINE_VERSION,
                department: this.departmentId,
                seed: this.seed,
                missionId: this.mission.id,
                events: [...this.events]
            }
        };

        this.renderResults();
    }

    renderResults() {

        this.root.replaceChildren();

        const shell = element(
            'main',
            undefined,
            'wj-op-shell'
        );

        const result = this.result;

        const card = element(
            'section',
            undefined,
            'wj-op-card'
        );

        card.append(
            element('h1', 'MISSION RESULTS'),
            element(
                'p',
                this.department.name
            ),
            element(
                'h2',
                `${result.competitiveScore.toLocaleString()} / 10,000`,
                'wj-op-score'
            ),
            element('h2', result.rank),
            element(
                'p',
                `+${result.xp} XP`
            )
        );

        const stats = element(
            'div',
            undefined,
            'wj-op-facts'
        );

        const metrics = {
            'Accuracy': `${result.accuracy}%`,
            'Tasks Completed':
                `${result.completedTasks}/${result.totalTasks}`,
            'Errors': result.errors,
            'Duration': `${result.elapsedSeconds}s`,
            'Status': 'Practice result — not verified'
        };

        for (const [label, value] of
            Object.entries(metrics)) {

            const row = element(
                'div',
                undefined,
                'wj-op-fact'
            );

            row.append(
                element('span', label),
                element('strong', value)
            );

            stats.append(row);
        }

        card.append(stats);

        card.append(
            this.button(
                'PLAY AGAIN',
                () => this.restart(),
                'primary'
            ),

            this.button(
                'ALL DEPARTMENTS',
                () => this.exit()
            )
        );

        shell.append(card);

        this.root.append(shell);
    }

    restart() {

        if (this.disposed) return;

        clearInterval(this.timer);

        this.seed = (
            this.seed + 1
        ) >>> 0;

        this.rng = randomGenerator(this.seed);

        this.questions = this.createQuestions();

        this.index = 0;
        this.correct = 0;
        this.errors = 0;
        this.answered = false;
        this.finished = false;

        this.events = [{
            type: 'start',
            elapsedMs: 0
        }];

        this.startedAt = performance.now();

        this.render();

        this.timer = setInterval(
            () => this.tick(),
            250
        );
    }

    exit() {

        if (this.disposed) return;

        const onExit = this.options.onExit;

        this.dispose();

        onExit?.();
    }

    dispose() {

        if (this.disposed) return;

        this.disposed = true;

        clearInterval(this.timer);

        if (this.root?.open) {
            this.root.close();
        }

        this.root?.remove();

        this.root = null;
    }

    injectStyles() {

        if (
            document.getElementById(
                'wj-operation-styles'
            )
        ) return;

        const style = element('style');

        style.id = 'wj-operation-styles';

        style.textContent = `
            .wj-operation-game {
                position: fixed;
                inset: 0;
                width: 100%;
                height: 100%;
                max-width: none;
                max-height: none;
                margin: 0;
                padding: 24px;
                border: 0;
                box-sizing: border-box;
                background: #10151c;
                color: #f8fafc;
                overflow-y: auto;
                font-family: system-ui, sans-serif;
            }

            .wj-operation-game::backdrop {
                background: #10151c;
            }

            .wj-operation-game * {
                box-sizing: border-box;
            }

            .wj-op-shell {
                max-width: 850px;
                margin: auto;
            }

            .wj-op-header {
                display: flex;
                align-items: center;
                justify-content: space-between;
                color: #facc15;
                gap: 12px;
                padding-bottom: 20px;
                border-bottom: 1px solid #344052;
            }

            .wj-op-shell h1 {
                color: #facc15;
                font-size: clamp(28px, 6vw, 48px);
            }

            .wj-op-shell p {
                color: #b9c4d4;
                line-height: 1.5;
            }

            .wj-op-metrics {
                display: grid;
                grid-template-columns: repeat(3, 1fr);
                gap: 8px;
                margin: 20px 0;
            }

            .wj-op-metrics strong {
                padding: 14px 8px;
                background: #202936;
                border-radius: 12px;
                text-align: center;
                font-size: 13px;
            }

            .wj-op-shell progress {
                width: 100%;
                accent-color: #facc15;
                height: 14px;
            }

            .wj-op-card {
                background: #202936;
                border: 1px solid #344052;
                padding: 24px;
                border-radius: 20px;
                margin: 20px 0;
            }

            .wj-op-card small {
                color: #facc15;
                font-weight: 800;
            }

            .wj-op-facts {
                background: #111827;
                padding: 16px;
                border-radius: 12px;
                margin: 20px 0;
            }

            .wj-op-fact {
                display: flex;
                justify-content: space-between;
                align-items: center;
                gap: 16px;
                padding: 12px 0;
                border-bottom: 1px solid #344052;
            }

            .wj-op-fact:last-child {
                border-bottom: 0;
            }

            .wj-op-fact span {
                color: #aab4c4;
            }

            .wj-op-fact strong {
                text-align: right;
                overflow-wrap: anywhere;
            }

            .wj-op-answers {
                display: grid;
                gap: 12px;
            }

            .wj-op-button {
                background: #263141;
                color: #ffffff;
                border: 1px solid #405069;
                border-radius: 12px;
                padding: 14px 18px;
                min-height: 52px;
                font: inherit;
                font-weight: 700;
                cursor: pointer;
                touch-action: manipulation;
            }

            .wj-op-button.answer {
                width: 100%;
                text-align: left;
            }

            .wj-op-button:focus-visible {
                outline: 3px solid #facc15;
                outline-offset: 3px;
            }

            .wj-op-button.primary {
                background: #facc15;
                color: #111827;
                width: 100%;
                margin: 12px 0;
            }

            .wj-op-button.correct {
                background: #14532d;
                border-color: #4ade80;
            }

            .wj-op-button.incorrect {
                background: #7f1d1d;
                border-color: #f87171;
            }

            .wj-op-button:disabled {
                cursor: default;
            }

            .wj-op-feedback .success {
                color: #4ade80;
            }

            .wj-op-feedback .danger {
                color: #f87171;
            }

            .wj-op-score {
                font-size: clamp(30px, 8vw, 60px);
                color: #facc15;
            }

            @media (max-width: 520px) {
                .wj-operation-game {
                    padding: 14px;
                }

                .wj-op-card {
                    padding: 16px;
                }

                .wj-op-fact {
                    font-size: 13px;
                }
            }
        `;

        document.head.append(style);
    }
}