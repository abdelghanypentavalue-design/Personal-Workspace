import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface Task {
  id: string;
  title: string;
  description: string;
  expectedDuration: number; // minutes
  aiPriorityRank: number;
  isCompleted: boolean;
  isSkipped: boolean;
  scheduledStart: string;
  scheduledEnd: string;
  actualStart: string | null;
  actualEnd: string | null;
}

export interface DailyPlan {
  id: string;
  date: string;
  startTime: string;
  tasks: Task[];
  isActive: boolean;
  productivityScore: number;
}

interface TaskState {
  currentPlan: DailyPlan | null;
  plans: DailyPlan[];
  setCurrentPlan: (plan: DailyPlan) => void;
  updateTask: (taskId: string, updates: Partial<Task>) => void;
  completeTask: (taskId: string) => void;
  skipTask: (taskId: string) => void;
  startTask: (taskId: string) => void;
  reorderTasks: (tasks: Task[]) => void;
  clearCurrentPlan: () => void;
  generateId: () => string;
  removeTask: (taskId: string) => void;
}

export const useTaskStore = create<TaskState>()(
  persist(
    (set, _get) => ({
      currentPlan: null,
      plans: [],

      generateId: () => crypto.randomUUID(),

      setCurrentPlan: (plan) => set((state) => ({
        currentPlan: plan,
        plans: [...state.plans.filter(p => p.date !== plan.date), plan]
      })),

      updateTask: (taskId, updates) => set((state) => {
        if (!state.currentPlan) return state;
        return {
          currentPlan: {
            ...state.currentPlan,
            tasks: state.currentPlan.tasks.map(t =>
              t.id === taskId ? { ...t, ...updates } : t
            )
          }
        };
      }),

      completeTask: (taskId) => set((state) => {
        if (!state.currentPlan) return state;
        const updatedTasks = state.currentPlan.tasks.map(t =>
          t.id === taskId
            ? { ...t, isCompleted: true, actualEnd: new Date().toISOString() }
            : t
        );
        const completed = updatedTasks.filter(t => t.isCompleted).length;
        const score = Math.round((completed / updatedTasks.length) * 100);
        const updatedPlan = {
          ...state.currentPlan,
          tasks: updatedTasks,
          productivityScore: score
        };
        return {
          currentPlan: updatedPlan,
          plans: state.plans.map(p => p.date === updatedPlan.date ? updatedPlan : p)
        };
      }),

      skipTask: (taskId) => set((state) => {
        if (!state.currentPlan) return state;
        return {
          currentPlan: {
            ...state.currentPlan,
            tasks: state.currentPlan.tasks.map(t =>
              t.id === taskId ? { ...t, isSkipped: true } : t
            )
          }
        };
      }),

      startTask: (taskId) => set((state) => {
        if (!state.currentPlan) return state;
        return {
          currentPlan: {
            ...state.currentPlan,
            tasks: state.currentPlan.tasks.map(t =>
              t.id === taskId ? { ...t, actualStart: new Date().toISOString() } : t
            )
          }
        };
      }),

      reorderTasks: (tasks) => set((state) => {
        if (!state.currentPlan) return state;
        return {
          currentPlan: { ...state.currentPlan, tasks }
        };
      }),

      clearCurrentPlan: () => set({ currentPlan: null }),
      
      removeTask: (taskId) => set((state) => {
        if (!state.currentPlan) return state;
        const updatedTasks = state.currentPlan.tasks.filter(t => t.id !== taskId);
        
        // Recalculate score
        const completed = updatedTasks.filter(t => t.isCompleted).length;
        const score = updatedTasks.length > 0 ? Math.round((completed / updatedTasks.length) * 100) : 0;
        
        const updatedPlan = {
          ...state.currentPlan,
          tasks: updatedTasks,
          productivityScore: score
        };
        
        return {
          currentPlan: updatedPlan,
          plans: state.plans.map(p => p.date === updatedPlan.date ? updatedPlan : p)
        };
      }),
    }),
    { name: 'task-storage' }
  )
);
