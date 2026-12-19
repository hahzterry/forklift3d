/* Non-repeating practice decks, outside the deterministic forklift physics core. */
import { OPERATIONS, QUESTION_BANK_VERSION } from './scenarios.js';

export function freshRunSeed() {
    if (globalThis.crypto?.getRandomValues) {
        return globalThis.crypto.getRandomValues(new Uint32Array(1))[0];
    }
    return Math.floor(Math.random() * 4294967296) >>> 0;
}

export function shuffle(items, rng = Math.random) {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}

// History is ordered oldest → newest. Draw unseen questions first, then
// the least recently shown questions. Never repeat within a single deck.
export function selectDeck(items, count, rng = Math.random, history = [], key = item => item.id) {
    const keys = items.map(key);
    if (new Set(keys).size !== items.length) throw new Error('Duplicate practice-deck IDs');
    if (!Number.isInteger(count) || count < 1 || count > items.length) {
        throw new Error('Not enough unique practice tasks for this mission');
    }
    const recent = [...new Set(history)].filter(id => keys.includes(id));
    const seen = new Set(recent);
    const unseen = shuffle(items.filter(item => !seen.has(key(item))), rng);
    const byId = new Map(items.map(item => [key(item), item]));
    const older = recent.map(id => byId.get(id));
    return shuffle([...unseen, ...older].slice(0, count), rng);
}

export function buildQuestionDeck(department, count, rng = Math.random, history = []) {
    const templates = OPERATIONS[department]?.scenarios;
    if (!templates) throw new Error('Unknown question bank');
    return selectDeck(templates, count, rng, history).map(template => {
        const task = { ...template, ...(template.generate?.(rng) || {}) };
        const choices = shuffle(task.options.map((label, index) => ({label, correct: index === task.correct})), rng);
        return { ...task, options: choices.map(c => c.label), correct: choices.findIndex(c => c.correct) };
    });
}

const inMemoryHistory = new Map();
const storageKey = (scope, version) => 'wj.practice.history:' + version + ':' + scope;

export function readPracticeHistory(scope, version = QUESTION_BANK_VERSION) {
    const key = storageKey(scope, version);
    try {
        const raw = globalThis.localStorage?.getItem(key);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) return parsed.filter(id => typeof id === 'string');
        }
    } catch { /* Storage unavailable (e.g. private mode). */ }
    return [...(inMemoryHistory.get(key) || [])];
}

export function rememberPracticeTask(scope, id, version = QUESTION_BANK_VERSION) {
    const key = storageKey(scope, version);
    const history = readPracticeHistory(scope, version).filter(previous => previous !== id);
    history.push(id);
    inMemoryHistory.set(key, history);
    try { globalThis.localStorage?.setItem(key, JSON.stringify(history)); } catch { /* Session fallback. */ }
}
