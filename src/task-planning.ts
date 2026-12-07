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

export function splitTaskHours(totalHours: number, taskCount: number): number[] {
  if (!Number.isSafeInteger(totalHours) || totalHours < 1
    || !Number.isSafeInteger(taskCount) || taskCount < 1) {
    throw new TaskPlanningError('Rencana jam dan jumlah task tidak valid.');
  }
  const minimumHours = taskCount * 2;
  const maximumHours = taskCount * 8;
  if (totalHours % 2 !== 0) {
    throw new TaskPlanningError('Pembagian sprint hanya menerima estimasi 8, 4, atau 2 jam untuk setiap task.');
  }
  if (totalHours < minimumHours || totalHours > maximumHours) {
    throw new TaskPlanningError(`Total jam story harus antara ${minimumHours} dan ${maximumHours} untuk ${taskCount} task dengan estimasi 8, 4, atau 2 jam.`);
  }

  const extraAfterMinimum = totalHours - minimumHours;
  for (let eightCount = Math.floor(extraAfterMinimum / 6); eightCount >= 0; eightCount--) {
    const remainingAfterEights = extraAfterMinimum - eightCount * 6;
    if (remainingAfterEights % 2 !== 0) continue;
    const fourCount = remainingAfterEights / 2;
    if (eightCount + fourCount <= taskCount) {
      const twoCount = taskCount - eightCount - fourCount;
      return [
        ...Array.from({ length: eightCount }, () => 8),
        ...Array.from({ length: fourCount }, () => 4),
        ...Array.from({ length: twoCount }, () => 2)
      ];
    }
  }
  throw new TaskPlanningError('Total jam story tidak dapat dibagi menjadi estimasi 8, 4, atau 2 jam.');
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
  const minimumHours = plans.reduce((sum, plan) => sum + plan.taskCount * 2, 0);
  const maximumHours = plans.reduce((sum, plan) => sum + plan.taskCount * 8, 0);
  if (options.totalHours % 2 !== 0) {
    throw new TaskPlanningError('Total jam sprint harus dapat dibagi menjadi estimasi task 8, 4, atau 2 jam.');
  }
  if (!Number.isSafeInteger(minimumHours)
    || options.totalHours < minimumHours
    || options.totalHours > maximumHours) {
    throw new TaskPlanningError(`Total jam sprint harus antara ${minimumHours} dan ${maximumHours} agar setiap task dapat memiliki estimasi 8, 4, atau 2 jam.`);
  }

  const totalWeight = normalized.reduce((sum, weight) => sum + weight, 0);
  const possibleTotals = plans.map((plan) => {
    const totals: number[] = [];
    for (let totalHours = plan.taskCount * 2; totalHours <= plan.taskCount * 8; totalHours += 2) {
      try {
        splitTaskHours(totalHours, plan.taskCount);
        totals.push(totalHours);
      } catch {
        // Total hours such as 6 for one task cannot be formed from 8, 4, or 2.
      }
    }
    return totals;
  });

  type AllocationState = { score: number; totals: number[] };
  let allocations = new Map<number, AllocationState>([[0, { score: 0, totals: [] }]]);

  for (let index = 0; index < plans.length; index++) {
    const idealHours = options.totalHours * (normalized[index] / totalWeight);
    const next = new Map<number, AllocationState>();
    for (const [allocated, state] of allocations) {
      for (const totalHours of possibleTotals[index]) {
        const sum = allocated + totalHours;
        if (sum > options.totalHours) continue;
        const score = state.score + (totalHours - idealHours) ** 2;
        const previous = next.get(sum);
        if (!previous || score < previous.score) {
          next.set(sum, { score, totals: [...state.totals, totalHours] });
        }
      }
    }
    allocations = next;
  }

  const allocation = allocations.get(options.totalHours);
  if (!allocation) {
    throw new TaskPlanningError('Total jam sprint tidak dapat dialokasikan menjadi estimasi 8, 4, atau 2 jam untuk semua story.');
  }
  allocation.totals.forEach((totalHours, index) => {
    plans[index].totalHours = totalHours;
  });
  return plans;
}
