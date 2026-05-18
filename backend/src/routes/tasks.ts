import { Router } from 'express';
import { requireAuth, AuthRequest } from '../middleware/auth.js';
import { db } from '../lib/firebase.js';
import { localDb } from '../lib/localDb.js';
import crypto from 'crypto';

const router = Router();

interface TaskInput {
  title: string;
  description?: string;
  expectedDuration: number;
}

// AI Prioritization Logic
const calculatePriority = (tasks: TaskInput[]) => {
  return tasks.map((task, index) => {
    let score = 100;
    if (task.expectedDuration > 120) score -= 20;
    else if (task.expectedDuration < 30) score += 10;
    return { ...task, aiPriorityRank: score + index };
  }).sort((a, b) => b.aiPriorityRank - a.aiPriorityRank);
};

// Generate schedule
const generateSchedule = (tasks: any[], startTimeStr: string) => {
  const [hours, minutes] = startTimeStr.split(':').map(Number);
  let currentTime = new Date();
  currentTime.setHours(hours, minutes, 0, 0);

  return tasks.map(task => {
    const startTime = new Date(currentTime);
    currentTime.setMinutes(currentTime.getMinutes() + task.expectedDuration);
    const endTime = new Date(currentTime);
    currentTime.setMinutes(currentTime.getMinutes() + 10); // 10 min break
    return {
      ...task,
      scheduledStart: startTime.toISOString(),
      scheduledEnd: endTime.toISOString()
    };
  });
};

router.get('/plan/:date', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { date } = req.params;
    const userId = req.user.id;

    if (!db) {
      const plan = localDb.getPlan(userId, date as string);
      if (!plan) return res.status(404).json({ error: 'No plan found for this date' });
      return res.json(plan);
    }

    try {
      const plansSnapshot = await db.collection('daily_plans')
        .where('user_id', '==', userId)
        .where('date', '==', date)
        .limit(1)
        .get();

      if (plansSnapshot.empty) {
        // Double check local fallback
        const plan = localDb.getPlan(userId, date as string);
        if (!plan) return res.status(404).json({ error: 'No plan found for this date' });
        return res.json(plan);
      }

      const doc = plansSnapshot.docs[0];
      res.json({ id: doc.id, ...doc.data() });
    } catch (firestoreErr: any) {
      console.warn('Firestore fetch plan failed, falling back to local storage:', firestoreErr.message);
      const plan = localDb.getPlan(userId, date as string);
      if (!plan) return res.status(404).json({ error: 'No plan found for this date' });
      res.json(plan);
    }
  } catch (error: any) {
    console.error('Fetch plan error:', error);
    res.status(500).json({ error: 'Failed to fetch plan' });
  }
});

router.get('/history', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.user.id;

    if (!db) {
      return res.json(localDb.getHistory(userId));
    }

    try {
      const plansSnapshot = await db.collection('daily_plans')
        .where('user_id', '==', userId)
        .orderBy('date', 'desc')
        .limit(30)
        .get();

      const history = plansSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      res.json(history);
    } catch (firestoreErr: any) {
      console.warn('Firestore fetch history failed, falling back to local storage:', firestoreErr.message);
      res.json(localDb.getHistory(userId));
    }
  } catch (error: any) {
    console.error('Fetch history error:', error);
    res.status(500).json({ error: 'Failed to fetch history' });
  }
});

router.post('/save-plan', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { plan } = req.body;
    const userId = req.user.id;

    if (!plan || !plan.tasks || plan.tasks.length === 0) {
      return res.status(400).json({ error: 'Invalid plan data' });
    }

    if (!db) {
      const saved = localDb.savePlan(userId, plan);
      return res.json({ message: 'Plan saved locally (database fallback)', planId: saved.id });
    }

    try {
      // Use existing ID if provided, or find existing plan for this date
      let planId = plan.id;
      if (!planId) {
        const existing = await db.collection('daily_plans')
          .where('user_id', '==', userId)
          .where('date', '==', plan.date)
          .limit(1)
          .get();
        if (!existing.empty) {
          planId = existing.docs[0].id;
        }
      }

      const planRef = planId ? db.collection('daily_plans').doc(planId) : db.collection('daily_plans').doc();
      
      const payload = {
        user_id: userId,
        date: plan.date,
        startTime: plan.startTime,
        tasks: plan.tasks.map((t: any) => ({
          id: t.id || crypto.randomUUID(),
          title: t.title,
          description: t.description || '',
          expectedDuration: t.expectedDuration,
          aiPriorityRank: t.aiPriorityRank || 100,
          scheduledStart: t.scheduledStart,
          scheduledEnd: t.scheduledEnd,
          isCompleted: t.isCompleted || false,
          isSkipped: t.isSkipped || false,
          actualStart: t.actualStart || null,
          actualEnd: t.actualEnd || null
        })),
        productivityScore: plan.productivityScore || 0,
        created_at: new Date().toISOString()
      };

      await planRef.set(payload, { merge: true });

      // Save locally too for synchronization
      localDb.savePlan(userId, { ...payload, id: planRef.id });

      res.json({ message: 'Plan saved successfully', planId: planRef.id });
    } catch (firestoreErr: any) {
      console.warn('Firestore save plan failed, falling back to local storage:', firestoreErr.message);
      const saved = localDb.savePlan(userId, plan);
      res.json({ message: 'Plan saved locally (database fallback)', planId: saved.id });
    }
  } catch (error: any) {
    console.error('Save plan error:', error);
    res.status(500).json({ error: 'Failed to save plan' });
  }
});

// Update a specific task within a plan
router.patch('/:planId/tasks/:taskIndex', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { planId, taskIndex } = req.params;
    const updates = req.body;
    const userId = req.user.id;
    const idx = parseInt(taskIndex as string);

    if (!db) {
      const updated = localDb.updateTask(userId, planId as string, idx, updates);
      if (!updated) return res.status(404).json({ error: 'Plan or task not found' });
      return res.json({ message: 'Task updated locally (database fallback)' });
    }

    try {
      const planRef = db.collection('daily_plans').doc(planId as string);
      const doc = await planRef.get();

      if (!doc.exists || doc.data()?.user_id !== userId) {
        // Fallback to local
        const updated = localDb.updateTask(userId, planId as string, idx, updates);
        if (!updated) return res.status(404).json({ error: 'Plan not found' });
        return res.json({ message: 'Task updated locally (database fallback)' });
      }

      const data = doc.data();
      const tasks = data?.tasks || [];

      if (isNaN(idx) || idx < 0 || idx >= tasks.length) {
        return res.status(400).json({ error: 'Invalid task index' });
      }

      tasks[idx] = { ...tasks[idx], ...updates };

      // Recalculate productivity score if completion changed
      const completed = tasks.filter((t: any) => t.isCompleted).length;
      const productivityScore = Math.round((completed / tasks.length) * 100);

      await planRef.update({ tasks, productivityScore });
      
      // Update local storage too
      localDb.updateTask(userId, planId as string, idx, updates);

      res.json({ message: 'Task updated successfully' });
    } catch (firestoreErr: any) {
      console.warn('Firestore update task failed, falling back to local storage:', firestoreErr.message);
      const updated = localDb.updateTask(userId, planId as string, idx, updates);
      if (!updated) return res.status(404).json({ error: 'Plan or task not found' });
      res.json({ message: 'Task updated locally (database fallback)' });
    }
  } catch (error: any) {
    console.error('Update task error:', error);
    res.status(500).json({ error: 'Failed to update task' });
  }
});

router.delete('/:planId', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { planId } = req.params;
    const userId = req.user.id;

    if (!db) {
      const deleted = localDb.deletePlan(userId, planId as string);
      if (!deleted) return res.status(404).json({ error: 'Plan not found' });
      return res.json({ message: 'Plan deleted locally (database fallback)' });
    }

    try {
      const planRef = db.collection('daily_plans').doc(planId as string);
      const doc = await planRef.get();

      if (!doc.exists || doc.data()?.user_id !== userId) {
        const deleted = localDb.deletePlan(userId, planId as string);
        if (!deleted) return res.status(404).json({ error: 'Plan not found' });
        return res.json({ message: 'Plan deleted locally (database fallback)' });
      }

      await planRef.delete();
      localDb.deletePlan(userId, planId as string);
      res.json({ message: 'Plan deleted successfully' });
    } catch (firestoreErr: any) {
      console.warn('Firestore delete plan failed, falling back to local storage:', firestoreErr.message);
      const deleted = localDb.deletePlan(userId, planId as string);
      if (!deleted) return res.status(404).json({ error: 'Plan not found' });
      res.json({ message: 'Plan deleted locally (database fallback)' });
    }
  } catch (error: any) {
    console.error('Delete plan error:', error);
    res.status(500).json({ error: 'Failed to delete plan' });
  }
});

export default router;
