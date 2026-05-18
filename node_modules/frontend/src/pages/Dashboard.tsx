import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useTaskStore } from '../store/useTaskStore';
import type { Task } from '../store/useTaskStore';
import { CheckCircle2, Clock, TrendingUp, CalendarPlus, Play, SkipForward, Trophy, Edit2, Loader2 } from 'lucide-react';
import { format } from 'date-fns';
import { useState, useEffect } from 'react';
import EditTaskModal from '../components/EditTaskModal';
import { minutesToHHMM } from '../lib/timeUtils';
import { useAuth } from '../context/AuthContext';

export default function Dashboard() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { token } = useAuth();
  const { currentPlan, setCurrentPlan, completeTask, skipTask, startTask } = useTaskStore();
  const [fetching, setFetching] = useState(false);

  const today = format(new Date(), 'yyyy-MM-dd');
  const hasPlanToday = currentPlan && currentPlan.date === today;

  useEffect(() => {
    const fetchTodayPlan = async () => {
      if (token && !hasPlanToday) {
        setFetching(true);
        try {
          const backendUrl = import.meta.env.VITE_BACKEND_URL || 'http://localhost:3000';
          const response = await fetch(`${backendUrl}/api/tasks/plan/${today}`, {
            headers: { 'Authorization': `Bearer ${token}` }
          });
          if (response.ok) {
            const plan = await response.json();
            setCurrentPlan(plan);
          }
        } catch (err) {
          console.error('Failed to fetch today\'s plan:', err);
        } finally {
          setFetching(false);
        }
      }
    };

    fetchTodayPlan();
  }, [token, today, hasPlanToday, setCurrentPlan]);

  const tasks = hasPlanToday ? currentPlan!.tasks : [];
  const completedCount = tasks.filter(t => t.isCompleted).length;
  const remainingCount = tasks.filter(t => !t.isCompleted && !t.isSkipped).length;
  const score = hasPlanToday ? currentPlan!.productivityScore : 0;

  const currentTask = tasks.find(t => !t.isCompleted && !t.isSkipped);
  const [editingTask, setEditingTask] = useState<Task | null>(null);

  const stats = [
    { label: t('Tasks Completed'), value: `${completedCount}/${tasks.length}`, icon: CheckCircle2, color: 'text-green-400' },
    { label: t('Tasks Remaining'), value: remainingCount.toString(), icon: Clock, color: 'text-yellow-400' },
    { label: t('Productivity Score'), value: `${score}%`, icon: TrendingUp, color: 'text-primary-light' },
  ];

  if (fetching && !hasPlanToday) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center space-y-4">
        <Loader2 className="w-12 h-12 animate-spin text-primary-light" />
        <p className="text-gray-400">{t('Syncing your plan...')}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <header>
        <h1 className="text-3xl font-bold text-white">{t('Welcome back')} 👋</h1>
        <p className="text-gray-400 mt-1">{format(new Date(), 'EEEE, MMMM d, yyyy')}</p>
      </header>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {stats.map((stat, i) => (
          <motion.div
            key={stat.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
            className="glass-panel p-5 flex items-center gap-4"
          >
            <div className={`p-3 rounded-xl bg-surface border border-surfaceBorder ${stat.color}`}>
              <stat.icon size={24} />
            </div>
            <div>
              <p className="text-sm text-gray-400">{stat.label}</p>
              <p className="text-2xl font-bold">{stat.value}</p>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Current Task */}
      {hasPlanToday ? (
        <div className="space-y-4">
          {/* Active task card */}
          {currentTask ? (
            <motion.div
              layout
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ type: 'spring', stiffness: 300, damping: 24 }}
              className="glass-panel p-6 border-primary/40 shadow-[0_0_30px_rgba(157,78,221,0.15)] relative overflow-hidden"
            >
              <div className="flex items-center gap-2 mb-3">
                <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
                <span className="text-sm text-gray-400 font-medium">{t('Current Task')}</span>
              </div>
              <h2 className="text-xl font-bold mb-1">{currentTask.title}</h2>
              {currentTask.description && (
                <p className="text-gray-400 text-sm mb-4">{currentTask.description}</p>
              )}
              <div className="flex items-center gap-2 text-sm text-gray-500 mb-4">
                <Clock size={14} />
                <span>{minutesToHHMM(currentTask.expectedDuration)}</span>
                <span className="mx-2">•</span>
                <span>
                  {format(new Date(currentTask.scheduledStart), 'hh:mm a')} - {format(new Date(currentTask.scheduledEnd), 'hh:mm a')}
                </span>
              </div>
              <div className="flex gap-3">
                {!currentTask.actualStart ? (
                  <button
                    onClick={() => startTask(currentTask.id)}
                    className="glass-button flex items-center gap-2"
                  >
                    <Play size={16} /> {t('Start Task')}
                  </button>
                ) : (
                  <button
                    onClick={() => completeTask(currentTask.id)}
                    className="glass-button flex items-center gap-2 !bg-green-600/80 hover:!bg-green-600 !border-green-500/50"
                  >
                    <CheckCircle2 size={16} /> {t('Complete Task')}
                  </button>
                )}
                <button
                  onClick={() => skipTask(currentTask.id)}
                  className="glass-button-secondary flex items-center gap-2"
                >
                  <SkipForward size={16} /> {t('Skip Task')}
                </button>
              </div>
            </motion.div>
          ) : (
            <div className="glass-panel p-8 text-center">
              <Trophy size={48} className="mx-auto text-yellow-400 mb-3" />
              <h2 className="text-xl font-bold">All tasks done for today!</h2>
              <p className="text-gray-400 mt-1">{t('Productivity Score')}: {score}%</p>
            </div>
          )}

          {/* Task list */}
          <div className="glass-panel p-5">
            <h3 className="text-lg font-semibold mb-4">{t("Today's Schedule")}</h3>
            <div className="space-y-3">
              {tasks.map((task, i) => (
                <motion.div
                  key={task.id}
                  layout
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.05, type: 'spring', stiffness: 100 }}
                  whileHover={{ scale: 1.01 }}
                  whileTap={{ scale: 0.99 }}
                  className={`flex items-center gap-4 p-3 rounded-xl border transition-colors ${
                    task.isCompleted
                      ? 'border-green-500/30 bg-green-500/5'
                      : task.isSkipped
                      ? 'border-gray-600/30 bg-gray-600/5 opacity-50'
                      : 'border-surfaceBorder bg-surface/30'
                  }`}
                >
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold shrink-0 ${
                    task.isCompleted ? 'bg-green-500/20 text-green-400' : 'bg-primary/20 text-primary-light'
                  }`}>
                    {task.isCompleted ? '✓' : i + 1}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className={`font-medium truncate ${task.isCompleted ? 'line-through text-gray-500' : ''}`}>
                      {task.title}
                    </p>
                    <p className="text-xs text-gray-500">
                      {format(new Date(task.scheduledStart), 'hh:mm a')} - {format(new Date(task.scheduledEnd), 'hh:mm a')}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-gray-500 shrink-0">{minutesToHHMM(task.expectedDuration)}</span>
                    {!task.isCompleted && (
                      <button 
                        onClick={() => setEditingTask(task)}
                        className="p-1 hover:bg-surface/50 rounded-lg text-gray-500 hover:text-primary-light transition-colors"
                      >
                        <Edit2 size={14} />
                      </button>
                    )}
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
          <EditTaskModal 
            task={editingTask}
            isOpen={!!editingTask}
            onClose={() => setEditingTask(null)}
          />
        </div>
      ) : (
        /* No plan state */
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="glass-panel p-12 text-center"
        >
          <CalendarPlus size={56} className="mx-auto text-gray-600 mb-4" />
          <h2 className="text-xl font-semibold text-gray-300 mb-2">{t('No tasks scheduled')}</h2>
          <p className="text-gray-500 mb-6">Set up your day to get started</p>
          <button
            onClick={() => navigate('/daily-setup')}
            className="glass-button text-lg px-8 py-3"
          >
            {t('Go to Daily Setup')}
          </button>
        </motion.div>
      )}
    </div>
  );
}
