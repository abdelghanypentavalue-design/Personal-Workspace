import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Clock, AlignLeft, Type, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useTaskStore } from '../store/useTaskStore';
import type { Task } from '../store/useTaskStore';
import { minutesToHHMM, hhmmToMinutes, isValidHHMM } from '../lib/timeUtils';
import { supabase, isFallbackMode } from '../lib/supabase';

interface EditTaskModalProps {
  task: Task | null;
  isOpen: boolean;
  onClose: () => void;
}

export default function EditTaskModal({ task, isOpen, onClose }: EditTaskModalProps) {
  const { t } = useTranslation();
  const { updateTask, removeTask } = useTaskStore();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [duration, setDuration] = useState(''); // HH:MM
  const [startTime, setStartTime] = useState(''); // HH:MM
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (task) {
      setTitle(task.title);
      setDescription(task.description || '');
      setDuration(minutesToHHMM(task.expectedDuration));
      setStartTime(new Date(task.scheduledStart).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }));
    }
  }, [task]);

  const handleSave = async () => {
    if (!task) return;
    if (!title || !isValidHHMM(duration) || !isValidHHMM(startTime)) {
      alert(t('Please enter valid title and time formats (HH:MM)'));
      return;
    }

    setLoading(true);
    try {
      const durationMinutes = hhmmToMinutes(duration);
      
      // Calculate new end time based on start time and duration
      const [h, m] = startTime.split(':').map(Number);
      const start = new Date(task.scheduledStart);
      start.setHours(h, m, 0, 0);
      
      const end = new Date(start);
      end.setMinutes(end.getMinutes() + durationMinutes);

      const updates = {
        title,
        description,
        expectedDuration: durationMinutes,
        scheduledStart: start.toISOString(),
        scheduledEnd: end.toISOString(),
      };

      // 1. Sync with Backend (Skip if in mock/fallback mode)
      if (!isFallbackMode) {
        const { data: { session } } = await supabase.auth.getSession();
        if (session?.access_token) {
          const backendUrl = import.meta.env.VITE_BACKEND_URL || 'http://localhost:3000';
          const response = await fetch(`${backendUrl}/api/tasks/${task.id}`, {
            method: 'PATCH',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${session.access_token}`
            },
            body: JSON.stringify({
              title: updates.title,
              description: updates.description,
              expected_duration_minutes: updates.expectedDuration,
              scheduled_start_time: updates.scheduledStart,
              scheduled_end_time: updates.scheduledEnd
            })
          });

          if (!response.ok) {
            throw new Error('Failed to update task on server');
          }
        }
      }

      // 2. Update Local Store
      updateTask(task.id, updates);
      alert(t('Task updated successfully!'));
      onClose();
    } catch (err) {
      console.error('Failed to update task:', err);
      alert(t('Failed to update task. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!task) return;
    if (!confirm(t('Are you sure you want to delete this task?'))) return;

    setLoading(true);
    try {
      // 1. Sync with Backend (Skip if in mock/fallback mode)
      if (!isFallbackMode) {
        const { data: { session } } = await supabase.auth.getSession();
        if (session?.access_token) {
          const backendUrl = import.meta.env.VITE_BACKEND_URL || 'http://localhost:3000';
          const response = await fetch(`${backendUrl}/api/tasks/${task.id}`, {
            method: 'DELETE',
            headers: {
              'Authorization': `Bearer ${session.access_token}`
            }
          });
          if (!response.ok) throw new Error('Failed to delete task from backend');
        }
      }

      // 2. Update Local Store
      removeTask(task.id);
      alert(t('Task deleted successfully!'));
      onClose();
    } catch (err: any) {
      console.error('Failed to delete task:', err);
      alert(err.message || t('Failed to delete task'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-background/80 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="glass-panel w-full max-w-lg p-6 relative z-10 space-y-6"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold flex items-center gap-2 text-primary-light">
                {t('Edit Task')}
              </h2>
              <div className="flex items-center gap-2">
                <button 
                  onClick={handleDelete}
                  className="p-2 hover:bg-red-500/10 rounded-full text-red-400 transition-colors"
                  title={t('Delete Task')}
                >
                  <Trash2 size={20} />
                </button>
                <button onClick={onClose} className="p-2 hover:bg-surface/50 rounded-full text-gray-400">
                  <X size={20} />
                </button>
              </div>
            </div>

            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm text-gray-400 flex items-center gap-2">
                  <Type size={14} /> {t('Task Title')}
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="glass-input w-full"
                  placeholder={t('What needs to be done?')}
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm text-gray-400 flex items-center gap-2">
                  <AlignLeft size={14} /> {t('Description')}
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="glass-input w-full min-h-[100px] py-3"
                  placeholder={t('Add some details...')}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm text-gray-400 flex items-center gap-2">
                    <Clock size={14} /> {t('Start Time')} (HH:MM)
                  </label>
                  <input
                    type="text"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="glass-input w-full"
                    placeholder="09:00"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm text-gray-400 flex items-center gap-2">
                    <Clock size={14} /> {t('Duration')} (HH:MM)
                  </label>
                  <input
                    type="text"
                    value={duration}
                    onChange={(e) => setDuration(e.target.value)}
                    className="glass-input w-full"
                    placeholder="01:30"
                  />
                </div>
              </div>
            </div>

            <div className="flex gap-3 pt-4">
              <button
                onClick={onClose}
                className="flex-1 glass-button-secondary py-3"
              >
                {t('Cancel')}
              </button>
              <button
                onClick={handleSave}
                disabled={loading}
                className="flex-1 glass-button py-3 disabled:opacity-50"
              >
                {loading ? t('Saving...') : t('Save Changes')}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
