import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import { useTaskStore } from '../store/useTaskStore';
import { BarChart3, CheckCircle2, XCircle, Clock, TrendingUp } from 'lucide-react';
import { format } from 'date-fns';
import { minutesToHHMM } from '../lib/timeUtils';

export default function Reports() {
  const { t } = useTranslation();
  const { plans } = useTaskStore();

  // Sort plans newest first
  const sortedPlans = [...plans].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <header>
        <h1 className="text-3xl font-bold text-white">{t('Reports')}</h1>
        <p className="text-gray-400 mt-1">{t('History')}</p>
      </header>

      {sortedPlans.length === 0 ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="glass-panel p-12 text-center"
        >
          <BarChart3 size={56} className="mx-auto text-gray-600 mb-4" />
          <p className="text-gray-400">{t('No reports yet')}</p>
        </motion.div>
      ) : (
        <div className="space-y-4">
          {sortedPlans.map((plan, idx) => {
            const completed = plan.tasks.filter(t => t.isCompleted).length;
            const missed = plan.tasks.filter(t => !t.isCompleted && !t.isSkipped).length;
            const skipped = plan.tasks.filter(t => t.isSkipped).length;
            const totalTime = plan.tasks
              .filter(t => t.isCompleted)
              .reduce((sum, t) => sum + t.expectedDuration, 0);

            return (
              <motion.div
                key={plan.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.05 }}
                className="glass-panel p-5"
              >
                {/* Date header */}
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-semibold">
                    {format(new Date(plan.date + 'T00:00:00'), 'EEEE, MMM d, yyyy')}
                  </h2>
                  <div className="flex items-center gap-2">
                    <TrendingUp size={16} className="text-primary-light" />
                    <span className={`text-lg font-bold ${
                      plan.productivityScore >= 75 ? 'text-green-400' :
                      plan.productivityScore >= 50 ? 'text-yellow-400' : 'text-red-400'
                    }`}>
                      {plan.productivityScore}%
                    </span>
                  </div>
                </div>

                {/* Stats row */}
                <div className="grid grid-cols-3 gap-3 mb-4">
                  <div className="bg-green-500/10 border border-green-500/20 rounded-xl p-3 text-center">
                    <CheckCircle2 size={18} className="mx-auto text-green-400 mb-1" />
                    <p className="text-xl font-bold text-green-400">{completed}</p>
                    <p className="text-xs text-gray-400">{t('Completed')}</p>
                  </div>
                  <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-3 text-center">
                    <XCircle size={18} className="mx-auto text-red-400 mb-1" />
                    <p className="text-xl font-bold text-red-400">{missed + skipped}</p>
                    <p className="text-xs text-gray-400">{t('Missed')}</p>
                  </div>
                  <div className="bg-primary/10 border border-primary/20 rounded-xl p-3 text-center">
                    <Clock size={18} className="mx-auto text-primary-light mb-1" />
                    <p className="text-xl font-bold text-primary-light">{minutesToHHMM(totalTime)}</p>
                    <p className="text-xs text-gray-400">{t('Total Time')}</p>
                  </div>
                </div>

                {/* Task list */}
                <div className="space-y-2">
                  {plan.tasks.map((task) => (
                    <div
                      key={task.id}
                      className={`flex items-center gap-3 p-2.5 rounded-lg text-sm ${
                        task.isCompleted
                          ? 'text-green-300/80'
                          : task.isSkipped
                          ? 'text-gray-500 line-through'
                          : 'text-red-300/80'
                      }`}
                    >
                      {task.isCompleted ? (
                        <CheckCircle2 size={14} className="text-green-500 shrink-0" />
                      ) : (
                        <XCircle size={14} className="text-red-500 shrink-0" />
                      )}
                      <span className="truncate">{task.title}</span>
                      <span className="ml-auto text-xs text-gray-500 shrink-0">{minutesToHHMM(task.expectedDuration)}</span>
                    </div>
                  ))}
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
