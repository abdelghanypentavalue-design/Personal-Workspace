import { Router } from 'express';
import { requireAuth, AuthRequest } from '../middleware/auth.js';
import { createClient } from '@supabase/supabase-js';

const router = Router();
const supabase = createClient(process.env.SUPABASE_URL || '', process.env.SUPABASE_SERVICE_ROLE_KEY || '');

interface TaskInput {
  title: string;
  description?: string;
  expected_duration_minutes: number;
}

// AI Prioritization Logic
const calculatePriority = (tasks: TaskInput[]) => {
  // A heuristic approach: Sort by a combination of shorter tasks having higher priority for quick wins, 
  // and we'll just assign an arbitrary rank if there's no complex NLP needed.
  // In a real scenario, this could hit an LLM API to score based on semantic importance.
  return tasks.map((task, index) => {
    let score = 100;
    // Penalize very long tasks slightly to encourage momentum
    if (task.expected_duration_minutes > 120) score -= 20;
    else if (task.expected_duration_minutes < 30) score += 10;
    
    return { ...task, ai_priority_rank: score + index };
  }).sort((a, b) => b.ai_priority_rank - a.ai_priority_rank);
};

// Generate schedule
const generateSchedule = (tasks: any[], startTimeStr: string) => {
  const [hours, minutes] = startTimeStr.split(':').map(Number);
  let currentTime = new Date();
  currentTime.setHours(hours, minutes, 0, 0);

  return tasks.map(task => {
    const startTime = new Date(currentTime);
    currentTime.setMinutes(currentTime.getMinutes() + task.expected_duration_minutes);
    const endTime = new Date(currentTime);
    
    // Add a 10 minute break between tasks
    currentTime.setMinutes(currentTime.getMinutes() + 10);
    
    return {
      ...task,
      scheduled_start_time: startTime.toISOString(),
      scheduled_end_time: endTime.toISOString()
    };
  });
};

router.post('/generate-plan', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { tasks, startTime, date } = req.body; // tasks: TaskInput[4]
    const userId = req.user.id;

    if (!tasks || tasks.length !== 4) {
      return res.status(400).json({ error: 'Exactly 4 tasks are required' });
    }

    // 1. Analyze and prioritize tasks
    const prioritizedTasks = calculatePriority(tasks);

    // 2. Schedule time slots
    const scheduledTasks = generateSchedule(prioritizedTasks, startTime);

    // 3. Save to database (in a real app, wrap in a transaction)
    // Create daily plan
    const { data: planData, error: planError } = await supabase
      .from('daily_plans')
      .insert({ user_id: userId, date, start_time: startTime })
      .select()
      .single();

    if (planError) throw planError;

    // Save tasks
    const tasksToInsert = scheduledTasks.map(t => ({
      user_id: userId,
      daily_plan_id: planData.id,
      title: t.title,
      description: t.description,
      expected_duration_minutes: t.expected_duration_minutes,
      ai_priority_rank: t.ai_priority_rank
    }));

    const { data: savedTasks, error: tasksError } = await supabase
      .from('tasks')
      .insert(tasksToInsert)
      .select();

    if (tasksError) throw tasksError;

    // Save schedules
    const schedulesToInsert = savedTasks.map((t: any, index: number) => ({
      user_id: userId,
      task_id: t.id,
      scheduled_start_time: scheduledTasks[index].scheduled_start_time,
      scheduled_end_time: scheduledTasks[index].scheduled_end_time
    }));

    const { error: scheduleError } = await supabase
      .from('task_schedule')
      .insert(schedulesToInsert);

    if (scheduleError) throw scheduleError;

    res.json({ message: 'Plan generated successfully', planId: planData.id, tasks: scheduledTasks });
  } catch (error: any) {
    console.error('Plan generation error:', error);
    res.status(500).json({ error: 'Failed to generate plan' });
  }
});

router.post('/save-plan', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { plan } = req.body; // Expects a plan object matching DailyPlan structure
    const userId = req.user.id;

    if (!plan || !plan.tasks || plan.tasks.length === 0) {
      return res.status(400).json({ error: 'Invalid plan data' });
    }

    // 1. Save Daily Plan
    const { data: planData, error: planError } = await supabase
      .from('daily_plans')
      .insert({ user_id: userId, date: plan.date, start_time: plan.startTime })
      .select()
      .single();

    if (planError) throw planError;

    // 2. Save Tasks
    const tasksToInsert = plan.tasks.map((t: any) => ({
      user_id: userId,
      daily_plan_id: planData.id,
      title: t.title,
      description: t.description,
      expected_duration_minutes: t.expectedDuration,
      ai_priority_rank: t.aiPriorityRank
    }));

    const { data: savedTasks, error: tasksError } = await supabase
      .from('tasks')
      .insert(tasksToInsert)
      .select();

    if (tasksError) throw tasksError;

    // 3. Save Schedule
    const schedulesToInsert = savedTasks.map((t: any, index: number) => ({
      user_id: userId,
      task_id: t.id,
      scheduled_start_time: plan.tasks[index].scheduledStart,
      scheduled_end_time: plan.tasks[index].scheduledEnd
    }));

    const { error: scheduleError } = await supabase
      .from('task_schedule')
      .insert(schedulesToInsert);

    if (scheduleError) throw scheduleError;

    res.json({ message: 'Plan saved successfully', planId: planData.id });
  } catch (error: any) {
    console.error('Save plan error:', error);
    res.status(500).json({ error: 'Failed to save plan' });
  }
});

router.patch('/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;
    const { title, description, expected_duration_minutes, scheduled_start_time, scheduled_end_time } = req.body;
    const userId = req.user.id;

    // Update Task
    const { error: taskError } = await supabase
      .from('tasks')
      .update({
        title,
        description,
        expected_duration_minutes
      })
      .eq('id', id)
      .eq('user_id', userId);

    if (taskError) throw taskError;

    // Update Schedule if provided
    if (scheduled_start_time || scheduled_end_time) {
      const { error: scheduleError } = await supabase
        .from('task_schedule')
        .update({
          scheduled_start_time,
          scheduled_end_time
        })
        .eq('task_id', id)
        .eq('user_id', userId);

      if (scheduleError) throw scheduleError;
    }

    res.json({ message: 'Task updated successfully' });
  } catch (error: any) {
    console.error('Update task error:', error);
    res.status(500).json({ error: 'Failed to update task' });
  }
});

router.delete('/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    // 1. Delete from task_schedule first (due to foreign key)
    const { error: scheduleError } = await supabase
      .from('task_schedule')
      .delete()
      .eq('task_id', id)
      .eq('user_id', userId);

    if (scheduleError) throw scheduleError;

    // 2. Delete from tasks
    const { error: taskError } = await supabase
      .from('tasks')
      .delete()
      .eq('id', id)
      .eq('user_id', userId);

    if (taskError) throw taskError;

    res.json({ message: 'Task deleted successfully' });
  } catch (error: any) {
    console.error('Delete task error:', error);
    res.status(500).json({ error: 'Failed to delete task' });
  }
});

export default router;
