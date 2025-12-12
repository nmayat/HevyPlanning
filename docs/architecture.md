# Architecture and Planning Blueprint

This document outlines a flexible, goal-first training planner that runs as a local web/chat app and integrates with the Hevy public API for data import/export. The agent operates with human-in-the-loop control and keeps goals, constraints, and equipment in a persistent knowledge base.

## Core Principles
- **Single flexible goal archetype:** All goals are represented with one schema (target outcome, priority attributes, time horizon, constraints). The agent mutates this record conversationally and re-evaluates planning without switching archetypes.
- **Conversational intake:** The agent drives a dialogue to collect and confirm goals, constraints (injuries, movements to avoid, substitutions), equipment, weekly availability, and progression style (RPE/RIR, %1RM, fixed reps).
- **Human override:** Every plan or adjustment is suggested, with user approval required before locking changes.
- **Two-plane planning:** Global plans (macro/meso cycles) set structure; local plans (sessions) derive from the current block and can be posted to Hevy for execution.
- **Feedback loop:** Completed sessions and user feedback feed into adjustments for future sessions (load, volume, exercise substitutions, added rest).
- **Single-user assumption:** No multi-tenant management; local store and one Hevy API key per install.

## High-Level System
- **UI layer (PWA + chat):** Chat-style interface suitable for Samsung mobile and browser use. Minimal dashboard surfaces saved goals, constraints, and upcoming sessions.
- **Agent core:** Small agent graph/state machine that tracks missing info, proposes training style per goal, and updates plans when inputs change.
- **Knowledge base:** Local store for goals, constraints, equipment, preferences, and history summaries. All fields remain editable via chat commands.
- **Planner:** Global and local planners that produce mesocycle blocks and session templates with load targets.
- **Hevy integration:** Import recent workouts for baselines and adherence; optionally post planned sessions to Hevy. Authentication pulled from a local hidden file (e.g., `.env.local`) not committed to git.

## Data Model (local store)
Use a single, goal-parameterized schema and keep Hevy logs as the source of truth. Suggested TypeScript-style interfaces:

- **UserProfile** `{ id, name, experience, preferredProgression, sessionLengthMin, daysPerWeek, restDayConstraints[] }`
- **Goal** `{ id, statement, timeHorizonWeeks, priorities[], targetCapabilities[], priorityMuscleGroups[], constraints: { painRules, patternsToAvoid[], substitutions[] }, aggressiveness, notes, updatedAt }`
- **Equipment** `{ location, items[], preferredAlternates[] }`
- **KnowledgeBase** `{ profile: UserProfile, goal: Goal, equipment: Equipment, heuristicsVersion, auditLog[] }`
- **PlanningState** `{ macrocycle: { phase, startDate, endDate }, mesocycle: { week, split, weeklySetsCaps }, sessionRules: { intensityStyle, loadModel }, adherence: { plannedVsDone }, fatigueFlags[] }`
- **SessionPlan** `{ id, date, blockWeek, movements[], targets: { sets, reps, rpeOrPercent }, loadSuggestions[], substitutions[], notes, hevyPlannedWorkoutId?, status: draft|posted|archived }`
- **SessionFeedback** `{ sessionPlanId, hevyWorkoutId, completedAt, painFlags[], fatigueScore, setOutcomes[], deloadRecommendation?, substitutionNotes }`

All entities remain mutable through chat commands (e.g., `/set goal`, `/set equipment`). PlanningState is derived and re-computed when Goal or constraints change rather than manually edited.

### Suggested modules/classes (per client)
- **storage.ts** — CRUD for KnowledgeBase and persisted summaries (IndexedDB/local file). Exposes `loadStore()`, `saveStore()`, `upsertGoal()`.
- **hevyClient.ts** — Thin wrapper for the Hevy REST API with typed calls: `fetchWorkouts({since})`, `postPlannedWorkout(sessionPlan)`, `resolveCompleted(plannedId)`.
- **planner.ts** — Global/meso/session planners that take `{goal, equipment, planningState, hevySummaries}` and emit `PlanningState` + `SessionPlan[]`.
- **reviewer.ts** — Safety checks for load jumps, pain rules, and equipment mismatches; returns annotations or deload suggestions.
- **profiler.ts** — Extracts updates from chat text into `UserProfile`, `Goal`, `Equipment`; writes audit entries.
- **feedbackAdapter.ts** — Maps imported Hevy workouts to `SessionFeedback`, triggers planner to adjust upcoming sessions.
- **agentOrchestrator.ts** — Routes conversation turns, tracks missing fields, and coordinates calls to planner/reviewer/hevy client.

## Conversation Flow
1. **Goal capture & refinement:** Collect goal, time horizon, preferred split suggestion; confirm. Allow `/set goal ...` to update later.
2. **Constraints & equipment:** Query injuries, movements to avoid, substitutions, available equipment, days/week, session length.
3. **Progression preference:** Ask for RPE/RIR vs. %1RM vs. fixed rep schemes; set defaults per goal if unspecified.
4. **Plan proposal:** Generate a mesocycle (4–6 weeks) with weekly split and set targets. Present for approval.
5. **Session generation:** Create the next session with exercises, sets/reps/RPE/%1RM, and optional load estimates; offer to post to Hevy.
6. **Execution & feedback:** After completion, import the Hevy workout (or accept manual input), capture pain/fatigue flags, and adjust upcoming sessions (load deload, swap movements, add rest).

## Agent Graph (LLM-driven MAS)
LLM components can stay lightweight with clear roles and shared memory:

- **Orchestrator:** Tracks conversation state, missing fields, and routes to specialist agents. Maintains system prompts that enforce safety and goal-parameterization.
- **Profiler:** Extracts/updates UserProfile, Goal, and Equipment from chat turns; writes to the KnowledgeBase.
- **Planner:** Generates PlanningState and SessionPlan objects using heuristics and Hevy history. Accepts constraints, applies progression caps, and produces rationale for user approval.
- **Reviewer:** Validates safety (pain rules, load jumps, equipment mismatches) and suggests substitutions/deloads.
- **Hevy Sync:** Calls the Hevy API to import completed workouts and optionally post SessionPlans; reconciles planned vs. done IDs.
- **Feedback Adapter:** Reads Hevy completions, updates SessionFeedback, and triggers Planner to adjust future sessions.

Shared context: cache KnowledgeBase, last Hevy import summaries, and prior SessionPlans. Agents communicate through structured messages (JSON payloads) to keep costs low and avoid prompt bloat.

### Message contracts (LLM calls)
- **Planner request → response:** `input: {goal, equipment, planningState?, hevySummaries}` → `output: {planningState, sessionPlans[], rationale}`.
- **Reviewer request → response:** `input: {sessionPlans, goal.constraints, fatigueFlags, painRules}` → `output: {sessionPlansAnnotated, warnings[], substitutions[]}`.
- **Profiler extraction:** `input: {latestChatTurn}` → `output: {profileDelta?, goalDelta?, equipmentDelta?, auditNote}` (can run on a small local model to save cost).
- **Orchestrator state:** maintains `{missingFields[], pendingApprovals[], lastHevySync}` to route calls and reduce prompt size.

## LLM Usage and Cost Control
- **Model choices:** Use a hosted LLM (e.g., ChatGPT API) for reasoning-heavy steps (planner/reviewer) and a lightweight local/edge model or rules for simple extraction (profiler, heuristics, routing).
- **Prompt discipline:** Keep prompts short, send only the necessary slices of the KnowledgeBase, and prefer structured responses. Summarize long histories into rolling summaries instead of raw logs.
- **Caching & reuse:** Reuse recent planner outputs and deltas when only small changes occur (e.g., equipment update). Avoid re-generating full macro plans unless the goal/time horizon changes.
- **User subscription:** A personal ChatGPT/OpenAI API key is sufficient; single-user flow means one key stored locally. Costs stay low by limiting token-heavy calls to plan generation or major goal shifts.

## Hevy API Integration Details
- **Import:** Poll or on-demand fetch recent workouts (`/v1/workouts`) using the API key from `.env.local`. Map exercises to movement patterns/muscle groups, summarize volumes/RPE trends, and link Hevy workout IDs to SessionPlans.
- **Export:** Create planned workouts via POST to Hevy (once user approves a SessionPlan). Store the returned workout ID in `SessionPlan.hevyPlannedWorkoutId` for reconciliation.
- **Reconciliation:** After a workout, compare `hevyPlannedWorkoutId` with completed workouts. If found, attach outcomes to SessionFeedback; if not, treat the workout as ad hoc but still incorporate its data into load baselines.
- **Minimal duplication:** Do not store full set-by-set logs locally—cache summaries (e.g., weekly volume per pattern, recent top sets) and references to Hevy IDs to keep the local store small.

## Planning Heuristics
- **Goal-parameterized:** Use the single goal schema to select set/volume ranges, intensity style (RPE/RIR/%1RM/fixed reps), and weekly progressions. Avoid hard-coded archetype branches; instead, read goal attributes (e.g., prioritize strength on squat/hinge, or conditioning volume) and derive prescriptions.
- **Safety and adaptation:** Apply caps on week-to-week volume/load increases, enforce pain/fatigue triggers for substitutions or deloads, and prefer substitutions aligned with the user’s equipment.

## Hevy API Communication Cheatsheet
- **Auth:** Bearer token from `.env.local` injected into requests. Single-user key is sufficient.
- **Key endpoints:**
  - `GET /v1/workouts?from=ISO_DATE` — recent completed workouts for baselining and feedback.
  - `POST /v1/workouts` — create a planned workout; store returned `id` on `SessionPlan.hevyPlannedWorkoutId`.
  - `GET /v1/exercises` (if available) — map exercise IDs to movement patterns and muscle groups.
- **Posting plan shape (example):** send exercises with sets/reps/RPE/% and notes; include a `client_reference_id` to reconcile with SessionPlan IDs locally.
- **Reconciliation loop:**
  1. Import recent workouts; match by `hevyPlannedWorkoutId` or `client_reference_id`.
  2. Attach outcomes to `SessionFeedback`; summarize load/volume deltas.
  3. Trigger planner with `{feedback, fatigueFlags}` to adjust upcoming sessions.

## Hevy API Integration (summary)
- **Auth:** Single-user key stored locally in `.env.local` (not tracked) and injected into client calls; provide a settings UI to paste/update it.
- **Import:** Hevy remains the source of truth for completed workouts; import summaries for planning without duplicating full logs.
- **Export:** Post approved SessionPlans as planned workouts to Hevy so the user can run them in-app and feed completions back.
- **Sync:** Reconcile planned vs. completed via returned workout IDs; attach outcomes to SessionFeedback and refresh PlanningState.

## Persistence & Privacy
- Local storage (e.g., IndexedDB or local file) for goals, constraints, equipment, and plan state; no cloud requirement. Hidden auth file keeps API credentials out of VCS. Avoid duplicating Hevy workout data; store summaries and references (IDs) only.

## Next Steps (implementation path)
1. Scaffold a PWA/chat shell with local storage for profile/goals/equipment.
2. Implement the agent state machine for conversational intake and goal updates.
3. Build planners for global blocks and per-session generation using heuristics above.
4. Add Hevy API client: auth via `.env.local`, import history, and optional post of planned sessions.
5. Wire feedback loop to adjust loads/volume and regenerate sessions after each workout.
