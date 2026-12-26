export interface Base { id: string; updated_at: string; deleted: boolean; dirty: 0 | 1; rev: number }
export interface Profile extends Base {
  sex: 'm' | 'f' | null; birth_date: string | null; height_cm: number | null; weight_kg: number | null
  goal_kcal: number | null; goal_protein: number | null; goal_carbs: number | null; goal_fat: number | null
  steps_base: number
}
export interface Exercise extends Base { name: string; muscle: string }
export interface RoutineItem { key: string; exercise: string; muscle: string; sets: number; reps: string; load: number | null; rest: number }
export interface Routine extends Base { name: string; notes: string | null; position: number; items: RoutineItem[] }
export interface WorkoutSet { reps: number | null; load: number | null; done: boolean }
export interface WorkoutEntry { key: string; exercise: string; muscle: string; target: string; rest: number; sets: WorkoutSet[] }
export interface Workout extends Base {
  date: string; name: string; routine_id: string | null; started_at: string; finished_at: string | null
  kcal: number | null; avg_hr: number | null; entries: WorkoutEntry[]
}
/** Valores por 100 g */
export interface Food extends Base {
  name: string; kcal: number; protein: number; carbs: number; fat: number; fiber: number; portion_g: number | null
}
export interface FoodLog extends Base {
  date: string; meal: string; food_id: string | null; name: string; grams: number
  kcal: number; protein: number; carbs: number; fat: number; fiber: number
}
export interface Activity extends Base {
  date: string; type: string; minutes: number; distance_km: number | null; kcal: number | null
  avg_hr: number | null; notes: string | null; source: string
}
/** id = data AAAA-MM-DD */
export interface Daily extends Base { steps: number | null; weight_kg: number | null }

export interface Tables {
  profile: Profile; exercises: Exercise; routines: Routine; workouts: Workout
  foods: Food; food_logs: FoodLog; activities: Activity; daily: Daily
}
export type TableName = keyof Tables
export const TABLES: TableName[] = ['profile', 'exercises', 'routines', 'workouts', 'foods', 'food_logs', 'activities', 'daily']
