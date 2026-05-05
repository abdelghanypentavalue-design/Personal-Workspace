import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, GripVertical, ArrowRight, Brain } from 'lucide-react';
import { useTaskStore } from '../store/useTaskStore';
import type { Task } from '../store/useTaskStore';
import { prioritizeTasks, generateSchedule } from '../lib/aiEngine.ts';
import { format } from 'date-fns';
import { supabase, isFallbackMode } from '../lib/supabase.ts';
import { hhmmToMinutes, isValidHHMM } from '../lib/timeUtils.ts';

interface TaskInput {
  title: string;
  description: string;
  expectedDuration: string; // HH:MM
}

export default function DailySetup() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { setCurrentPlan } = useTaskStore();

  const [step, setStep] = useState<'input' | 'review'>('input');
  const [startTime, setStartTime] = useState('10:00');
  const [loading, setLoading] = useState(false);
  const [taskInputs, setTaskInputs] = useState<TaskInput[]>([
    { title: '', description: '', expectedDuration: '00:45' },
    { title: '', description: '', expectedDuration: '00:45' },
    { title: '', description: '', expectedDuration: '00:45' },
    { title: '', description: '', expectedDuration: '00:45' },
  ]);
  const [generatedTasks, setGeneratedTasks] = useState<Task[]>([]);
  const [dragIdx, setDragIdx] = useState<number | null>(null);

  const updateTaskInput = (index: number, field: keyof TaskInput, value: string | number) => {
    setTaskInputs(prev => prev.map((t, i) => i === index ? { ...t, [field]: value } : t));
  };

  const isValid = taskInputs.every(t => t.title.trim().length > 0 && isValidHHMM(t.expectedDuration));

  const handleGenerate = () => {
    if (!isValid) return;
    setLoading(true);
    
    // Simulate AI thinking delay
    setTimeout(() => {
      const dateStr = format(new Date(), 'yyyy-MM-dd');
      const normalizedTasks = taskInputs.map(t => ({
        ...t,
        expectedDuration: hhmmToMinutes(t.expectedDuration)
      }));
      // @ts-ignore - prioritizeTasks expects number but we've normalized it
      const prioritized = prioritizeTasks(normalizedTasks);
      const scheduled = generateSchedule(prioritized, startTime, dateStr);
      setGeneratedTasks(scheduled);
      setStep('review');
      setLoading(false);
    }, 1200);
  };

  const handleAcceptAndStart = async () => {
    const dateStr = format(new Date(), 'yyyy-MM-dd');
    const plan = {
      id: crypto.randomUUID(),
      date: dateStr,
      startTime,
      tasks: generatedTasks,
      isActive: true,
      productivityScore: 0,
    };
    
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;
      
      if (token && !isFallbackMode) {
        const backendUrl = import.meta.env.VITE_BACKEND_URL || 'http://localhost:3000';
        await fetch(`${backendUrl}/api/tasks/save-plan`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({ plan })
        });
      }
    } catch (err) {
      console.error('Failed to save plan to backend:', err);
    }

    setCurrentPlan(plan);
    navigate('/dashboard');
  };

  const handleUseOriginalOrder = () => {
    const dateStr = format(new Date(), 'yyyy-MM-dd');
    const normalizedTasks = taskInputs.map(t => ({
      ...t,
      expectedDuration: hhmmToMinutes(t.expectedDuration)
    }));
    // @ts-ignore
    const scheduled = generateSchedule(normalizedTasks, startTime, dateStr);
    setGeneratedTasks(scheduled);
  };

  // Drag and drop reorder
  const handleDragStart = (idx: number) => setDragIdx(idx);
  const handleDragOver = (e: React.DragEvent, idx: number) => {
    e.preventDefault();
    if (dragIdx === null || dragIdx === idx) return;
    const newTasks = [...generatedTasks];
    const [removed] = newTasks.splice(dragIdx, 1);
    newTasks.splice(idx, 0, removed);
    // Recalculate schedule times
    const [hours, minutes] = startTime.split(':').map(Number);
    let currentMinutes = hours * 60 + minutes;
    const rescheduled = newTasks.map((task) => {
      const startDate = new Date(format(new Date(), 'yyyy-MM-dd') + 'T00:00:00');
      startDate.setMinutes(currentMinutes);
      const endDate = new Date(format(new Date(), 'yyyy-MM-dd') + 'T00:00:00');
      currentMinutes += task.expectedDuration;
      endDate.setMinutes(currentMinutes);
      currentMinutes += 10;
      return { ...task, scheduledStart: startDate.toISOString(), scheduledEnd: endDate.toISOString() };
    });
    setGeneratedTasks(rescheduled);
    setDragIdx(idx);
  };
  const handleDragEnd = () => setDragIdx(null);

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <header className="text-center">
        <h1 className="text-3xl font-bold text-white">{t('Daily Setup')}</h1>
        <p className="text-gray-400 mt-2">{t('Plan your day')}</p>
      </header>

      <AnimatePresence mode="wait">
        {step === 'input' ? (
          <motion.div
            key="input"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="space-y-5"
          >
            {/* Start Time */}
            <div className="glass-panel p-5">
              <h2 className="text-lg font-semibold mb-3 text-primary-light">{t('Start Time')}</h2>
              <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
                <label className="text-gray-300 text-sm">{t('When do you want to start?')}</label>
                <input
                  type="time"
                  className="glass-input !w-40"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                />
              </div>
            </div>

            {/* Task Inputs */}
            <div className="glass-panel p-5 space-y-4">
              <h2 className="text-lg font-semibold text-primary-light">{t('Your 4 Tasks')}</h2>
              {taskInputs.map((task, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.08 }}
                  className="bg-surface/50 p-4 rounded-xl border border-surfaceBorder/50 focus-within:border-primary/50 transition-colors"
                >
                  <div className="flex items-center gap-3 mb-2">
                    <span className="bg-primary/20 text-primary-light w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm shrink-0">
                      {i + 1}
                    </span>
                    <input
                      type="text"
                      placeholder={`${t('Task Title')} ${i + 1}`}
                      className="bg-transparent border-none focus:outline-none text-white text-lg w-full placeholder-gray-600"
                      value={task.title}
                      onChange={(e) => updateTaskInput(i, 'title', e.target.value)}
                    />
                  </div>
                  <div className="flex gap-3 pl-11">
                    <input
                      type="text"
                      placeholder={t('Optional description')}
                      className="bg-transparent border-none focus:outline-none text-gray-400 text-sm flex-1"
                      value={task.description}
                      onChange={(e) => updateTaskInput(i, 'description', e.target.value)}
                    />
                    <div className="flex items-center gap-1 shrink-0">
                      <input
                        type="text"
                        placeholder="00:45"
                        className="bg-surface border border-surfaceBorder rounded-lg px-2 py-1 text-sm w-20 text-white text-center"
                        value={task.expectedDuration}
                        onChange={(e) => updateTaskInput(i, 'expectedDuration', e.target.value)}
                      />
                      <span className="text-xs text-gray-500">{t('HH:MM')}</span>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>

            {/* Generate Button */}
            <button
              onClick={handleGenerate}
              disabled={!isValid || loading}
              className="glass-button text-lg px-8 py-3.5 w-full flex items-center justify-center gap-3 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {loading ? (
                <>
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  {t('Generating...')}
                </>
              ) : (
                <>
                  <Brain size={22} /> {t('Analyze & Generate Plan')}
                </>
              )}
            </button>
          </motion.div>
        ) : (
          <motion.div
            key="review"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 20 }}
            className="space-y-5"
          >
            {/* AI Result */}
            <div className="glass-panel p-5 border-primary/30">
              <div className="flex items-center gap-2 mb-4">
                <Sparkles size={20} className="text-secondary" />
                <h2 className="text-lg font-semibold">{t('AI Suggested Order')}</h2>
              </div>
              <p className="text-sm text-gray-400 mb-4">
                Drag to reorder tasks. Times will adjust automatically.
              </p>

              <div className="space-y-2">
                {generatedTasks.map((task, i) => (
                  <motion.div
                    key={task.id}
                    layout
                    draggable
                    onDragStart={() => handleDragStart(i)}
                    onDragOver={(e) => handleDragOver(e as unknown as React.DragEvent, i)}
                    onDragEnd={handleDragEnd}
                    className={`flex items-center gap-3 p-3 rounded-xl border cursor-grab active:cursor-grabbing transition-colors ${
                      dragIdx === i
                        ? 'border-primary bg-primary/10'
                        : 'border-surfaceBorder bg-surface/30 hover:border-surfaceBorder'
                    }`}
                  >
                    <GripVertical size={16} className="text-gray-600 shrink-0" />
                    <span className="bg-primary/20 text-primary-light w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0">
                      {i + 1}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">{task.title}</p>
                      <p className="text-xs text-gray-500">
                        {format(new Date(task.scheduledStart), 'hh:mm a')} → {format(new Date(task.scheduledEnd), 'hh:mm a')} ({task.expectedDuration}m)
                      </p>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>

            {/* Action buttons */}
            <div className="flex flex-col sm:flex-row gap-3">
              <button
                onClick={handleUseOriginalOrder}
                className="glass-button-secondary flex-1 py-3 flex items-center justify-center gap-2"
              >
                {t('Use My Order')}
              </button>
              <button
                onClick={handleAcceptAndStart}
                className="glass-button flex-1 py-3 flex items-center justify-center gap-2 text-lg"
              >
                {t('Start My Day')} <ArrowRight size={20} />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
