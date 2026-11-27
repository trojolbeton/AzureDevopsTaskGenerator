import type { StoryDetails } from './azure-devops.js';

export type GenerationOptions = {
  language: 'id' | 'en';
  role: 'frontend' | 'backend' | 'fullstack' | 'tester';
} & (
  | { mode: 'per-story'; tasksPerStory: number; hoursPerTask: number }
  | { mode: 'sprint'; totalHours: number; maxTasksPerStory: number }
);

export interface StoryPlan {
  storyId: number;
  taskCount: number;
  totalHours: number;
}

export class TaskPlanningError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TaskPlanningError';
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function positiveInteger(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 1) {
    throw new TaskPlanningError(`${label} harus berupa bilangan bulat positif.`);
  }
  return value;
}

export function parseGenerationOptions(value: unknown): GenerationOptions {
  if (!isRecord(value)) {
    throw new TaskPlanningError('Pilih opsi pembuatan task terlebih dahulu.');
  }
  const { language, role, mode } = value;
  if (language !== 'id' && language !== 'en') {
    throw new TaskPlanningError('Pilih bahasa Indonesia atau Inggris.');
  }
  if (role !== 'frontend' && role !== 'backend' && role !== 'fullstack' && role !== 'tester') {
    throw new TaskPlanningError('Pilih satu peran untuk pembuatan task.');
  }
  if (mode === 'per-story') {
    return {
      language, role, mode,
      tasksPerStory: positiveInteger(value.tasksPerStory, 'Jumlah task per story'),
      hoursPerTask: positiveInteger(value.hoursPerTask, 'Jam per task')
    };
  }
  if (mode === 'sprint') {
    return {
      language, role, mode,
      totalHours: positiveInteger(value.totalHours, 'Total jam sprint'),
      maxTasksPerStory: positiveInteger(value.maxTasksPerStory, 'Maksimum task per story')
    };
  }
  throw new TaskPlanningError('Pilih satu metode pembagian task dan jam.');
}

export function planTasks(stories: StoryDetails[], options: GenerationOptions): StoryPlan[] {
  if (stories.length === 0) {
    throw new TaskPlanningError('Pilih minimal satu User Story.');
  }
  if (options.mode === 'per-story') {
    const totalHours = options.tasksPerStory * options.hoursPerTask;
    if (!Number.isSafeInteger(totalHours)) {
      throw new TaskPlanningError('Jumlah jam per story terlalu besar.');
    }
    return stories.map((story) => ({
      storyId: story.id,
      taskCount: options.tasksPerStory,
      totalHours
    }));
  }

  const weights = stories.map((story) => {
    const points = story.storyPoints;
    if (points === null || points === 0) return 1;
    if (typeof points !== 'number' || !Number.isFinite(points) || points < 0) {
      throw new TaskPlanningError('Story Points tidak valid pada User Story terpilih.');
    }
    return points;
  });
  const maxWeight = Math.max(...weights);
  const normalized = weights.map((weight) => weight / maxWeight);
  const plans = stories.map((story, index) => {
    const taskCount = Math.max(1, Math.round(normalized[index] * options.maxTasksPerStory));
    return { storyId: story.id, taskCount, totalHours: taskCount };
  });
  const minimumHours = plans.reduce((sum, plan) => sum + plan.taskCount, 0);
  if (!Number.isSafeInteger(minimumHours) || minimumHours > options.totalHours) {
    throw new TaskPlanningError('Total jam sprint tidak cukup untuk minimal 1 jam pada setiap task. Tambah total jam atau kurangi maksimum task per story.');
  }

  const remaining = options.totalHours - minimumHours;
  const totalWeight = normalized.reduce((sum, weight) => sum + weight, 0);
  let cumulativeWeight = 0;
  let allocated = 0;
  for (let index = 0; index < plans.length; index++) {
    cumulativeWeight += normalized[index];
    const next = index === plans.length - 1
      ? remaining
      : Math.min(remaining, Math.max(allocated, Math.floor(remaining * (cumulativeWeight / totalWeight))));
    plans[index].totalHours += next - allocated;
    allocated = next;
  }
  return plans;
}
