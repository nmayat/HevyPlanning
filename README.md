# Hevy Planning Agent

A local-first, agent-driven planner that designs and adapts strength training using the Hevy public API. Goals, constraints, and equipment are captured through a conversational flow and stored for ongoing planning. A flexible, single goal archetype is used so that goals can be updated in conversation and drive both global (macro) and local (session) planning without re-scaffolding the system.

## Overview
- Conversational setup captures goals, constraints, equipment, and preferences.
- Goals and constraints remain editable via chat and persist in a local knowledge base.
- Global (year/mesocycle) and local (session) plans are generated and adjusted with human-in-the-loop feedback.
- Uses Hevy API data for load baselines, adherence checks, and post-workout feedback.
- LLM-driven multi-agent system (MAS) keeps planning modular: profiler extracts data, planner drafts blocks/sessions, reviewer checks safety, and Hevy sync handles import/export.

## Quick Answers
- **Is the architecture flexible?** Yes—the planner uses one goal schema that can be mutated at any time; all plans derive from the current goal rather than fixed archetypes.
- **How does it talk to Hevy?** The app reads/writes via the public API; a local hidden file (e.g., `.env.local`) holds your API key to import workouts and optionally post planned ones.
- **Can I use my ChatGPT subscription?** Yes—one OpenAI/ChatGPT API key is enough. Expensive LLM calls are limited to planner/reviewer steps to keep costs low.

See [docs/architecture.md](docs/architecture.md) for detailed planning and data flow.

## Next steps
- Follow the milestone-by-milestone rollout in [docs/implementation_plan.md](docs/implementation_plan.md) to scaffold the chat-first app, wire the knowledge base, and integrate Hevy import/export.
- Start with local storage and chat commands for goal/equipment editing, then layer in the planner/reviewer loop and Hevy sync with reconciliation.
- Keep the API key in a local ignored file (e.g., `.env.local`) and treat Hevy as the source of truth for workout logs, using only summaries locally.

## Code scaffold
- `src/types.ts` defines the shared entities used by the agent (goal, profile, planning state, session plans, Hevy payloads).
- `src/storage.ts` provides simple JSON-based persistence for the single-user knowledge base plus helpers to update goals and equipment.
- `src/hevyClient.ts` is a thin wrapper around the Hevy REST API for importing workouts, posting planned sessions, and reconciling completions. Set `HEVY_API_KEY` in `.env.local` at runtime.
