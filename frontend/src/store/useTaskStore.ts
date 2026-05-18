import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { auth as firebaseAuth, isFirebaseFallback } from '../lib/firebase';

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
  completeTask: (taskId: string) => Promise<void>;
  skipTask: (taskId: string) => Promise<void>;
  startTask: (taskId: string) => Promise<void>;
  reorderTasks: (tasks: Task[]) => void;
  clearCurrentPlan: () => void;
  generateId: () => string;
  removeTask: (taskId: string) => void;
  setPlans: (plans: DailyPlan[]) => void;
}

const syncTaskUpdate = async (planId: string, taskIndex: number, updates: any) => {
  try {
    let token = 'mock-token';
    if (!isFirebaseFallback) {
      const user = firebaseAuth?.currentUser;
      if (!user) return;
      token = await user.getIdToken();
    }
    const backendUrl = import.meta.env.VITE_BACKEND_URL || 'http://localhost:3000';
    
    await fetch(`${backendUrl}/api/tasks/${planId}/tasks/${taskIndex}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify(updates)
    });
  } catch (err) {
    console.error('Failed to sync task update:', err);
  }
};

export const useTaskStore = create<TaskState>()(
  persist(
    (set, get) => ({
      currentPlan: null,
      plans: [],

      generateId: () => crypto.randomUUID(),

      setPlans: (plans) => set({ plans }),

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

      completeTask: async (taskId) => {
        const state = get();
        if (!state.currentPlan) return;

        const taskIndex = state.currentPlan.tasks.findIndex(t => t.id === taskId);
        if (taskIndex === -1) return;

        const updates = { isCompleted: true, actualEnd: new Date().toISOString() };
        
        set((state) => {
          if (!state.currentPlan) return state;
          const updatedTasks = state.currentPlan.tasks.map(t =>
            t.id === taskId ? { ...t, ...updates } : t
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
        });

        await syncTaskUpdate(state.currentPlan.id, taskIndex, updates);
      },

      skipTask: async (taskId) => {
        const state = get();
        if (!state.currentPlan) return;

        const taskIndex = state.currentPlan.tasks.findIndex(t => t.id === taskId);
        if (taskIndex === -1) return;

        const updates = { isSkipped: true };

        set((state) => {
          if (!state.currentPlan) return state;
          return {
            currentPlan: {
              ...state.currentPlan,
              tasks: state.currentPlan.tasks.map(t =>
                t.id === taskId ? { ...t, ...updates } : t
              )
            }
          };
        });

        await syncTaskUpdate(state.currentPlan.id, taskIndex, updates);
      },

      startTask: async (taskId) => {
        const state = get();
        if (!state.currentPlan) return;

        const taskIndex = state.currentPlan.tasks.findIndex(t => t.id === taskId);
        if (taskIndex === -1) return;

        const updates = { actualStart: new Date().toISOString() };

        set((state) => {
          if (!state.currentPlan) return state;
          return {
            currentPlan: {
              ...state.currentPlan,
              tasks: state.currentPlan.tasks.map(t =>
                t.id === taskId ? { ...t, ...updates } : t
              )
            }
          };
        });

        await syncTaskUpdate(state.currentPlan.id, taskIndex, updates);
      },

      reorderTasks: (tasks) => {
        set((state) => {
          if (!state.currentPlan) return state;
          return {
            currentPlan: { ...state.currentPlan, tasks }
          };
        });

        const state = get();
        if (state.currentPlan) {
          (async () => {
            try {
              let token = 'mock-token';
              if (!isFirebaseFallback) {
                const user = firebaseAuth?.currentUser;
                if (!user) return;
                token = await user.getIdToken();
              }
              const backendUrl = import.meta.env.VITE_BACKEND_URL || 'http://localhost:3000';
              
              await fetch(`${backendUrl}/api/tasks/save-plan`, {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ plan: state.currentPlan })
              });
            } catch (err) {
              console.error('Failed to sync reordered tasks:', err);
            }
          })();
        }
      },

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
