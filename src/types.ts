export type IntensityStyle = 'rpe' | 'rir' | 'percent_1rm' | 'fixed_reps';

export interface UserProfile {
  id: string;
  name: string;
  experience: 'beginner' | 'intermediate' | 'advanced' | 'return_to_play';
  preferredProgression?: IntensityStyle;
  sessionLengthMin?: number;
  daysPerWeek?: number;
  restDayConstraints?: string[];
  notes?: string;
}

export interface PainRule {
  pattern: string;
  triggerDescription?: string;
  substitutionPreference?: string;
  threshold?: string;
}

export interface Substitution {
  pattern: string;
  preferredAlternates: string[];
}

export interface ConstraintSet {
  painRules?: PainRule[];
  patternsToAvoid?: string[];
  substitutions?: Substitution[];
}

export interface Goal {
  id: string;
  statement: string;
  timeHorizonWeeks?: number;
  priorities?: string[];
  targetCapabilities?: string[];
  priorityMuscleGroups?: string[];
  constraints?: ConstraintSet;
  aggressiveness?: 'conservative' | 'moderate' | 'fast';
  notes?: string;
  updatedAt: string;
}

export interface Equipment {
  location?: string;
  items: string[];
  preferredAlternates?: Record<string, string[]>;
}

export interface KnowledgeBase {
  profile: UserProfile;
  goal: Goal;
  equipment: Equipment;
  heuristicsVersion?: string;
  auditLog: AuditEntry[];
}

export interface PlanningState {
  macrocycle?: {
    phase?: string;
    startDate?: string;
    endDate?: string;
  };
  mesocycle?: {
    week?: number;
    split?: string;
    weeklySetsCaps?: Record<string, number>;
  };
  sessionRules?: {
    intensityStyle?: IntensityStyle;
    loadModel?: string;
  };
  adherence?: {
    plannedVsDone?: Record<string, number>;
  };
  fatigueFlags?: string[];
}

export interface TargetPrescription {
  sets: number;
  reps: number;
  rpeOrPercent?: number;
}

export interface SessionMovement {
  name: string;
  pattern?: string;
  equipment?: string;
  targets: TargetPrescription;
  loadSuggestionKg?: number;
  substitutionOptions?: string[];
  notes?: string;
}

export interface SessionPlan {
  id: string;
  date?: string;
  blockWeek?: number;
  movements: SessionMovement[];
  targets?: {
    sets?: number;
    reps?: number;
    rpeOrPercent?: number;
  };
  loadSuggestions?: number[];
  substitutions?: string[];
  notes?: string;
  hevyPlannedWorkoutId?: string;
  status: 'draft' | 'posted' | 'archived';
}

export interface SetOutcome {
  reps: number;
  weight: number;
  rpe?: number;
}

export interface SessionFeedback {
  sessionPlanId?: string;
  hevyWorkoutId?: string;
  completedAt?: string;
  painFlags?: string[];
  fatigueScore?: number;
  setOutcomes?: Record<string, SetOutcome[]>;
  deloadRecommendation?: string;
  substitutionNotes?: string[];
}

export interface AuditEntry {
  timestamp: string;
  actor: 'user' | 'agent';
  message: string;
}

export interface HevyExerciseSet {
  reps: number;
  weight: number;
  rpe?: number;
}

export interface HevyExercise {
  name: string;
  sets: HevyExerciseSet[];
  notes?: string;
}

export interface HevyWorkout {
  id: string;
  date: string;
  exercises: HevyExercise[];
  notes?: string;
  client_reference_id?: string;
}

export interface HevyPlannedWorkoutResponse {
  id: string;
  client_reference_id?: string;
}

export interface PlannerInput {
  goal: Goal;
  equipment: Equipment;
  planningState?: PlanningState;
  hevySummaries?: Record<string, unknown>;
}

export interface PlannerResult {
  planningState: PlanningState;
  sessionPlans: SessionPlan[];
  rationale?: string;
}
