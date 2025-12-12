import { HevyWorkout, HevyPlannedWorkoutResponse, SessionPlan } from './types';

const BASE_URL = 'https://api.hevyapp.com';

function getApiKey(): string {
  const key = process.env.HEVY_API_KEY;
  if (!key) {
    throw new Error('HEVY_API_KEY is not set. Provide it via .env.local and your runtime environment.');
  }
  return key;
}

async function hevyFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const apiKey = getApiKey();
  const response = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
      ...(init?.headers ?? {}),
    },
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Hevy API ${response.status}: ${body}`);
  }

  return (await response.json()) as T;
}

export async function fetchWorkouts(fromIsoDate?: string): Promise<HevyWorkout[]> {
  const query = fromIsoDate ? `?from=${encodeURIComponent(fromIsoDate)}` : '';
  return hevyFetch<HevyWorkout[]>(`/v1/workouts${query}`, { method: 'GET' });
}

export async function postPlannedWorkout(sessionPlan: SessionPlan): Promise<HevyPlannedWorkoutResponse> {
  const body = JSON.stringify({
    client_reference_id: sessionPlan.id,
    date: sessionPlan.date,
    exercises: sessionPlan.movements.map((movement) => ({
      name: movement.name,
      sets: [
        {
          reps: movement.targets.reps,
          weight: movement.loadSuggestionKg ?? 0,
          rpe: movement.targets.rpeOrPercent,
        },
      ],
      notes: movement.notes,
    })),
    notes: sessionPlan.notes,
  });

  return hevyFetch<HevyPlannedWorkoutResponse>('/v1/workouts', {
    method: 'POST',
    body,
  });
}

export async function resolveCompleted(plannedId: string): Promise<HevyWorkout | null> {
  const workouts = await fetchWorkouts();
  const matched = workouts.find((workout) => workout.client_reference_id === plannedId || workout.id === plannedId);
  return matched ?? null;
}
