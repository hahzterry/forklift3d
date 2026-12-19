import test from 'node:test';
import assert from 'node:assert/strict';
import { OPERATIONS, QUESTION_BANK_VERSION } from '../src/departments/scenarios.js';
import { DEPARTMENTS } from '../src/departments/registry.js';
import { buildQuestionDeck, selectDeck, readPracticeHistory, rememberPracticeTask } from '../src/departments/question-deck.js';
import { OperationsRun } from '../src/departments/operations.js';
import MissionEngine from '../src/systems/mission-engine.js';
import { PRODUCTS, createPickingInventory, createPickingOrders, seededRandom } from '../src/departments/picking.js';
import { INSPECTION_POINTS, OPERATIONAL_CHECKS } from '../src/sim/tasks.js';
import { newSim } from './helpers.mjs';

const unique = values => assert.equal(new Set(values).size, values.length);
const canonical = text => text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const ids = tasks => tasks.map(task => task.id);
const allQuestions = Object.values(OPERATIONS).flatMap(bank => bank.scenarios);

test('420 distinct question IDs, titles, instructions and situations; three distinct choices per question', () => {
    assert.equal(allQuestions.length, 420);
    for (const bank of Object.values(OPERATIONS)) assert.equal(bank.scenarios.length, 60);
    for (const key of ['id', 'title', 'instruction']) unique(allQuestions.map(q => canonical(q[key])));
    unique(allQuestions.map(q => canonical(q.facts.Situation)));
    for (const task of allQuestions) {
        assert.equal(task.options.length, 3);
        unique(task.options.map(label => label.normalize('NFKC').trim().toLowerCase().replace(/\s+/g, ' ')));
        assert.ok(task.correct >= 0 && task.correct < task.options.length);
        assert.ok(task.explanation.trim());
    }
});

for (const department of DEPARTMENTS.filter(d => OPERATIONS[d.id])) {
    test(department.name + ': all four mission levels, 20 seeds, both engines, no repeated tasks', () => {
        const bank = new Map(OPERATIONS[department.id].scenarios.map(q => [q.id, q]));
        for (const mission of department.missions) {
            for(let seed = 1; seed <= 20; seed++) {
                const run = new OperationsRun(department.id, mission.id, seededRandom(seed), () => 1000);
                const engine = new MissionEngine({departmentId:department.id, missionId:mission.id,seed});
                for (const questions of [run.tasks, engine.questions]) {
                    assert.equal(questions.length, mission.tasks);
                    unique(ids(questions));
                    unique(questions.map(q=>canonical(q.instruction)));
                    for (const q of questions) {
                        const expected = bank.get(q.id).options[0];
                        const chosen = typeof q.options[0] === 'string' ? q.options[q.correct] : q.options.find(c => c.correct)?.label;
                        assert.equal(chosen, expected);
                        if (typeof q.options[0] === 'object') assert.equal(q.options.filter(c => c.correct).length, 1);
                    }
                }
                for (const task of run.tasks) assert.equal(run.answer(task.correct).correct, true);
                const result = run.result();
                assert.equal(result.score, 100);
                assert.equal(result.questionBankVersion, QUESTION_BANK_VERSION);
                assert.equal(result.answers.length, mission.tasks);
                assert.equal(run.answer(0), null);
            }
        }
    });
    test(department.name + ': two expert runs cover all 60 questions; third run still unique', () => {
        const a = buildQuestionDeck(department.id, 30, seededRandom(1));
        const b = buildQuestionDeck(department.id, 30, seededRandom(2), ids(a));
        unique([...ids(a), ...ids(b)]);
        const c = buildQuestionDeck(department.id, 30, seededRandom(3), [...ids(a), ...ids(b)]);
        unique(ids(c));
        assert.deepEqual(new Set(ids(c)), new Set(ids(a)));
        // Replaying across different difficulty levels shares the department's bank history.
        const five = buildQuestionDeck(department.id, 5, seededRandom(5));
        const ten = buildQuestionDeck(department.id, 10, seededRandom(10), ids(five));
        const twenty = buildQuestionDeck(department.id, 20, seededRandom(20), [...ids(five), ...ids(ten)]);
        unique([...ids(five), ...ids(ten), ...ids(twenty)]);
    });
}

test('deck rejects duplicate IDs and undersized pools instead of silently repeating', () => {
    assert.throws(() => selectDeck([{id:'a'}, {id:'a'}], 2), /Duplicate/);
    assert.throws(() => selectDeck([{id:'a'}], 2), /Not enough/);
});

test('question history persists by scope and moves recent IDs to the end', () => {
    rememberPracticeTask('unit-test','a');
    rememberPracticeTask('unit-test','b');
    rememberPracticeTask('unit-test','a');
    assert.deepEqual(readPracticeHistory('unit-test'), ['b','a']);
    assert.deepEqual(readPracticeHistory('unit-test-other'), []);
});

function picking(seed,count,history=[]) {
    const rng=seededRandom(seed);
    return createPickingOrders(createPickingInventory(rng),count,rng,history);
}
test('100 unique SKUs; all four picking levels, 50 seeds; no duplicated target or scan location', () => {
    assert.equal(PRODUCTS.length,100);
    unique(PRODUCTS);
    for (const count of [5,10,20,50]) for(let seed=0;seed<50;seed++){
        const plan = picking(seed,count);
        assert.equal(plan.length,count);
        unique(plan.map(x=>x.sku));
        unique(plan.map(x=>x.location));
        for(const order of plan){
            assert.equal(order.choices.length,6);
            unique(order.choices.map(x=>x.sku));
            assert.equal(order.choices.filter(x=>x.sku===order.sku).length,1);
            assert.ok(order.quantity>=1 && order.quantity<=5);
        }
    }
    assert.deepEqual(picking(100,50),picking(100,50));
    assert.notDeepEqual(picking(100,50),picking(101,50));
});
test('two picking championship runs can cover 100 target SKUs without reuse', () => {
    const first=picking(1,50).map(x=>x.sku);
    const second=picking(2,50,first).map(x=>x.sku);
    unique([...first,...second]);
    const third=picking(3,50,[...first,...second]).map(x=>x.sku);
    unique(third);
    assert.deepEqual(new Set(third),new Set(first));
});

test('forklift inspection checks and shift objectives use unique identifiers', async () => {
    unique(ids([...INSPECTION_POINTS, ...OPERATIONAL_CHECKS]));
    const sim=await newSim();
    assert.equal(sim.tasks.objectives.length,8);
    unique(ids(sim.tasks.objectives));
});
