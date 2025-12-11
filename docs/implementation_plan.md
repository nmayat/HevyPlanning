# Implementation Plan

This plan translates the architecture into concrete development steps for a local-first, chat-centric planner that syncs with the Hevy public API. It assumes a single user, one API key stored locally, and a progressive rollout from a minimal shell to a feedback-aware planner.

## Milestones and tasks
### M1: Project scaffold (chat-first PWA shell)
- Bootstrap a minimal web app (e.g., React/Vite) with a chat pane and a small dashboard showing goal/profile snapshots.
- Add local persistence (IndexedDB/file) helpers: `loadStore`, `saveStore`, `upsertGoal`, `upsertEquipment`, `appendAudit`.
- Provide a settings screen to paste the Hevy API key into `.env.local` (ignored by git) and a test call button.

### M2: Knowledge base and goal editing
- Implement the single goal schema and supporting entities (`UserProfile`, `Goal`, `Equipment`, `PlanningState`, `SessionPlan`, `SessionFeedback`).
- Add chat commands (`/set goal`, `/set equipment`, `/set progression`) that mutate the store and append audit entries.
- Surface a “current goal” card summarizing the latest goal statement, priorities, time horizon, constraints, and equipment.

### M3: Planner + reviewer loop
- Implement heuristics for mesocycle + session generation driven by goal attributes (volume bands, intensity style, substitutions, caps on week-to-week jumps).
- Add reviewer checks for pain rules, load jumps, equipment mismatches; annotate session plans with warnings/deload suggestions.
- Keep human-in-the-loop: planner output is “draft” until user approves; reviewer runs before posting to Hevy.

### M4: Hevy sync and reconciliation
- Implement `hevyClient` wrappers for `GET /v1/workouts?from=ISO_DATE` and `POST /v1/workouts` with bearer auth from `.env.local`.
- Provide a one-click import to pull recent workouts; map to `SessionFeedback` summaries (volume per pattern, top sets, RPE trends).
- When a SessionPlan is approved, offer to post to Hevy; store the returned `id` and `client_reference_id` for reconciliation.
- Reconcile planned vs. completed workouts and update upcoming sessions (load/volume tweaks, substitutions, deloads if needed).

### M5: Feedback-driven adaptation
- After each import, run the feedback adapter to flag pain/fatigue and trigger targeted replans for the next 1–3 sessions.
- Maintain rolling summaries (per movement pattern and muscle group) instead of duplicating full logs; keep Hevy as the source of truth.

### M6: Cost controls and prompts
- Use a small/local model or rules for profiling and routing; reserve ChatGPT/OpenAI calls for planner/reviewer steps only.
- Keep prompts structured and short—send only the slices of the knowledge base needed for the current decision.
- Cache planner outputs and reuse when only small deltas occur (e.g., equipment tweak without goal change).

## Minimal file/module map (suggested)
- `src/storage.ts` — persistence for the knowledge base; ensures `.env.local` is ignored and loaded only at runtime.
- `src/hevyClient.ts` — typed API calls; injects bearer token from settings, exposes `fetchWorkouts`, `postPlannedWorkout`, `resolveCompleted`.
- `src/planner.ts` — mesocycle/session generation from `{goal, equipment, planningState, hevySummaries}`.
- `src/reviewer.ts` — safety checks and annotations.
- `src/feedbackAdapter.ts` — maps Hevy imports to `SessionFeedback` and calls planner for adjustments.
- `src/agentOrchestrator.ts` — conversation state, missing fields, approvals, and routing between agents/clients.
- `src/ui/ChatPane.tsx` and `src/ui/Dashboard.tsx` — chat-first UI plus snapshot cards for goal/equipment and next sessions.

## Conversation and decision checkpoints
- Intake ensures the orchestrator tracks missing fields: goal statement, time horizon, days/week, session length, equipment, pain rules, substitutions, progression style.
- Planning requests include only the current goal, equipment, recent summaries, and open warnings; reviewer returns annotated plans before posting to Hevy.
- User approval is required to: (a) lock a mesocycle, (b) post a session to Hevy, (c) apply deload/substitution changes suggested by feedback.

## Hevy API call shapes (example)
- **Import:** `GET /v1/workouts?from=2024-01-01T00:00:00Z` with `Authorization: Bearer <HEVY_API_KEY>`. Response maps to summaries: `{ workoutId, date, exercises: [{ name, sets: [{ reps, weight, rpe }] }], notes }`.
- **Export (planned workout):** `POST /v1/workouts` with body containing exercises, sets/reps/RPE/%1RM, and `client_reference_id: <SessionPlan.id>`. Store returned `id` as `SessionPlan.hevyPlannedWorkoutId`.
- **Reconciliation:** Match completed workouts via `hevyPlannedWorkoutId` or `client_reference_id`. Attach outcomes to `SessionFeedback` and trigger replans.

## Safety and adaptation defaults (tunable)
- Cap weekly volume increases to 10–15% per pattern; cap load jumps on main lifts to ~2.5–5% unless RPE is ≤7.
- If pain flags occur on a pattern, auto-substitute to a pre-approved alternate and cut load/sets for the next session; prompt user for confirmation.
- If cumulative fatigue or missed sessions occur, insert a recovery session or deload week and reduce volume/intensity accordingly.

## Acceptance checklist for the MVP
- Goals, equipment, and constraints can be created/edited via chat commands and viewed in the dashboard.
- Planner produces sessions from the current goal and equipment; reviewer annotates with safety notes.
- Approved sessions can be posted to Hevy and later reconciled with completed workouts.
- Feedback loop adjusts upcoming sessions based on imported Hevy data and user-reported pain/fatigue.
- All secrets stay local; no workout log duplication beyond rolling summaries.
