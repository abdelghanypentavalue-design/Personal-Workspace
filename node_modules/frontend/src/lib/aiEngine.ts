import type { Task } from '../store/useTaskStore.ts';

interface TaskInput {
  title: string;
  description: string;
  expectedDuration: number;
}

/**
 * AI Priority Engine - Local heuristic-based task prioritization
 * Scores tasks based on: estimated impact, time efficiency, and logical importance
 */
export function prioritizeTasks(tasks: TaskInput[]): TaskInput[] {
  const scored = tasks.map((task) => {
    let score = 50;

    // Time efficiency scoring
    if (task.expectedDuration <= 30) {
      score += 25; // Quick wins first for momentum
    } else if (task.expectedDuration <= 60) {
      score += 15; // Medium tasks
    } else if (task.expectedDuration <= 90) {
      score += 5;  // Long tasks
    } else {
      score -= 5;  // Very long tasks pushed later
    }

    // Title keyword analysis for importance signals
    const title = task.title.toLowerCase();
    const highPriorityKeywords = ['urgent', 'deadline', 'important', 'critical', 'meeting', 'call', 'submit', 'deliver', 'عاجل', 'مهم', 'اجتماع', 'تسليم'];
    const medPriorityKeywords = ['review', 'plan', 'prepare', 'design', 'write', 'مراجعة', 'تخطيط', 'تصميم', 'كتابة'];
    const lowPriorityKeywords = ['organize', 'clean', 'optional', 'read', 'browse', 'تنظيم', 'اختياري', 'قراءة'];

    if (highPriorityKeywords.some(k => title.includes(k))) score += 30;
    else if (medPriorityKeywords.some(k => title.includes(k))) score += 15;
    else if (lowPriorityKeywords.some(k => title.includes(k))) score -= 10;

    // Description presence bonus (more detailed = more thought through = likely important)
    if (task.description && task.description.length > 20) score += 10;

    return { ...task, _score: score };
  });

  // Sort by score descending (highest priority first)
  scored.sort((a, b) => b._score - a._score);

  return scored.map(({ _score, ...task }) => task);
}

/**
 * Smart Time Scheduling Engine
 * Generates realistic time slots based on start time and task durations
 * Includes break buffers between tasks
 */
export function generateSchedule(
  tasks: TaskInput[],
  startTimeStr: string,
  dateStr: string
): Task[] {
  const [hours, minutes] = startTimeStr.split(':').map(Number);
  const baseDate = new Date(dateStr + 'T00:00:00');
  let currentMinutes = hours * 60 + minutes;

  return tasks.map((task, index) => {
    const startMin = currentMinutes;
    const endMin = startMin + (task.expectedDuration || 45); // default 45 min

    const startDate = new Date(baseDate);
    startDate.setMinutes(startMin);

    const endDate = new Date(baseDate);
    endDate.setMinutes(endMin);

    // 10 min break between tasks
    currentMinutes = endMin + 10;

    return {
      id: crypto.randomUUID(),
      title: task.title,
      description: task.description,
      expectedDuration: task.expectedDuration || 45,
      aiPriorityRank: index + 1,
      isCompleted: false,
      isSkipped: false,
      scheduledStart: startDate.toISOString(),
      scheduledEnd: endDate.toISOString(),
      actualStart: null,
      actualEnd: null,
    };
  });
}
