# Warehouse Jobz — unique missions update

This release includes the prior Warehouse Badge Service upgrade (homepage, /warehouse-badges/, badge photos, pricing configurator, WordPress HTML) plus the following game changes.

## What changed

- Receiving, Packing, Inventory, Outbound, Quality Assurance, Dock & Yard Management, Warehouse Management: **60 individually authored practice scenarios per department** (420 total). Previously each of these seven departments had only three scenarios. The four mission levels still have 5, 10, 20 and 30 tasks.
- Both operations engines draw from the same question bank without replacement. The correct answer position is shuffled. Replays prioritize unseen questions, then the least recently shown questions only once the bank is exhausted.
- Question history is shared across difficulty levels within a department on the same browser and stored locally. If storage is unavailable, it falls back to session memory. Deleting site data, using a different browser/device, or simultaneous separate sessions can reset or bypass rotation. No player identity, personal data, or database migration is required for this feature.
- Order Picking: 100 distinct products and SKUs (previously 20), unique target SKU and scan location for every order in a mission; variable seeds for each new game, with unused targets prioritized across replays. The Championship remains 50 orders. Scanner distractor choices and basic scan/confirm actions may recur intentionally because they practice the same RF workflow.
- Two consecutive completed 30-question expert runs per department can cover all 60 questions without repetition when starting with fresh history. Two consecutive completed 50-order picking championship runs can cover all 100 target SKUs without repetition. Future runs recycle content only after the available unseen pool is exhausted. Every individual mission always uses unique tasks.
- Forklift is a physical skills simulation with eight distinct shift objectives and 14 unique pre-shift inspection/operational checks; its deterministic physics, safety checks and repeated practice drills remain unchanged.
- All existing scoring formulas, mission lengths, rank logic, and badge page remain unchanged. New question/catalog version fields and selection history identify generated tasks independently of the scoring version. Old seeded picking replays require the old catalog for exact reconstruction; new replay metadata carries the catalog version and history/order SKUs. Operations practice remains local and not a verified hiring assessment. Site-specific procedures are fictional exercise assumptions, not professional training or equipment certification.

## Test results

- `npm run test:questions`: 20 checks, including 420 unique prompts, 7 departments × 4 mission levels × 20 seeds × 2 engines (1,120 mission decks), 200 picking plans, two complete expert replays, and forklift identifiers.
- `npm test`: 30 passed, 0 failed (including the question tests).
- `npm run test:fleet`: 2 passed.
- `npm run test:e2e`: passed.
- `npm run build`: passed; existing large Rapier bundle size warning is still present.
- Chromium at 390px mobile viewport: used the actual department selection/game dialogs to complete 60 questions per question-based department (420 total) and 100 picking orders across two full championship runs; no repeated questions/target SKUs, observed JS page errors, or horizontal overflow in the question dialogs.

## Deploy

Extract the ZIP into a separate folder first, preserve existing environment variables and database configuration, and use the original Vercel/Node 22.x project settings:

```bash
npm ci
npm test
npm run build
```

Then commit the updated source and deploy. Do not copy node_modules or overwrite live database tables. See WAREHOUSE-BADGES-DEPLOYMENT.md for the badge page and separate WordPress snippet. This archive has not been deployed to the live site.
