import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAppStore } from '../store/useAppStore.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { Sun, Moon, Globe, Bell, LogOut, User, Camera, Loader2 } from 'lucide-react';
import { supabase, isFallbackMode } from '../lib/supabase.ts';

export default function Settings() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { theme, language, setTheme, setLanguage } = useAppStore();
  const { user, signOut } = useAuth();
  const [uploading, setUploading] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(user?.user_metadata?.avatar_url || null);
  const [fullName, setFullName] = useState(user?.user_metadata?.full_name || user?.user_metadata?.name || '');

  useEffect(() => {
    if (user?.user_metadata?.avatar_url) {
      setAvatarUrl(user.user_metadata.avatar_url);
    }
    if (user?.user_metadata?.full_name || user?.user_metadata?.name) {
      setFullName(user.user_metadata.full_name || user.user_metadata.name);
    }
  }, [user]);

  const handleLogout = async () => {
    await signOut();
    navigate('/login', { replace: true });
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (isFallbackMode) {
      alert(t('Avatar upload is disabled in demo mode.'));
      return;
    }

    try {
      setUploading(true);
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) return;

      const formData = new FormData();
      formData.append('avatar', file);

      const backendUrl = import.meta.env.VITE_BACKEND_URL || 'http://localhost:3000';
      const response = await fetch(`${backendUrl}/api/user/upload-avatar`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${session.access_token}`
        },
        body: formData
      });

      const data = await response.json();
      if (data.avatarUrl) {
        setAvatarUrl(data.avatarUrl);
        // We don't necessarily need to reload, but Supabase auth state might be stale
        // In a real app, we might want to refresh the session
      }
    } catch (err) {
      console.error('Failed to upload avatar:', err);
    } finally {
      setUploading(false);
    }
  };

  const handleLanguageChange = (lang: 'en' | 'ar') => {
    setLanguage(lang);
    i18n.changeLanguage(lang);
  };

  const requestNotificationPermission = async () => {
    if ('Notification' in window) {
      const permission = await Notification.requestPermission();
      if (permission === 'granted') {
        new Notification('Personal Workspace', {
          body: 'Notifications enabled successfully!',
          icon: '/pwa-192x192.png'
        });
      }
    }
  };

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <header>
        <h1 className="text-3xl font-bold text-white">{t('Settings')}</h1>
      </header>

      {/* Profile */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass-panel p-5"
      >
        <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
          <User size={20} className="text-primary-light" /> {t('Profile')}
        </h2>
        <div className="flex items-center gap-6">
          <div className="relative group">
            <div className="w-20 h-20 rounded-full bg-primary/20 border border-primary/40 flex items-center justify-center text-3xl font-bold text-primary-light overflow-hidden">
              {avatarUrl ? (
                <img 
                  src={avatarUrl.startsWith('http') ? avatarUrl : `${import.meta.env.VITE_BACKEND_URL || 'http://localhost:3000'}${avatarUrl}`} 
                  alt="Profile" 
                  className="w-full h-full object-cover" 
                />
              ) : (
                fullName?.[0]?.toUpperCase() || user?.email?.[0]?.toUpperCase() || user?.phone?.[0] || '?'
              )}
              {uploading && (
                <div className="absolute inset-0 bg-background/60 flex items-center justify-center">
                  <Loader2 className="w-6 h-6 animate-spin text-primary-light" />
                </div>
              )}
            </div>
            <label className="absolute -bottom-1 -right-1 p-2 bg-surface border border-surfaceBorder rounded-full cursor-pointer hover:bg-primary/20 transition-colors shadow-lg group-hover:scale-110">
              <Camera size={14} className="text-primary-light" />
              <input type="file" className="hidden" accept="image/*" onChange={handleAvatarUpload} disabled={uploading} />
            </label>
          </div>
          <div>
            <p className="text-xl font-bold text-white">{fullName || user?.email || user?.phone || 'User'}</p>
            <p className="text-sm text-gray-500">{user?.email || user?.phone}</p>
            <p className="text-xs text-gray-600 mt-1">ID: {user?.id?.slice(0, 8) || '—'}...</p>
          </div>
        </div>
      </motion.div>

      {/* Theme */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.05 }}
        className="glass-panel p-5"
      >
        <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
          {theme === 'dark' ? <Moon size={20} className="text-primary-light" /> : <Sun size={20} className="text-yellow-400" />}
          {t('Theme')}
        </h2>
        <div className="flex gap-3">
          <button
            onClick={() => setTheme('dark')}
            className={`flex-1 py-3 rounded-xl border text-center font-medium transition-all ${
              theme === 'dark'
                ? 'border-primary bg-primary/20 text-white'
                : 'border-surfaceBorder bg-surface text-gray-400 hover:text-white'
            }`}
          >
            🌙 {t('Dark')}
          </button>
          <button
            onClick={() => setTheme('light')}
            className={`flex-1 py-3 rounded-xl border text-center font-medium transition-all ${
              theme === 'light'
                ? 'border-primary bg-primary/20 text-white'
                : 'border-surfaceBorder bg-surface text-gray-400 hover:text-white'
            }`}
          >
            ☀️ {t('Light')}
          </button>
        </div>
      </motion.div>

      {/* Language */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="glass-panel p-5"
      >
        <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
          <Globe size={20} className="text-secondary" /> {t('Language')}
        </h2>
        <div className="flex gap-3">
          <button
            onClick={() => handleLanguageChange('en')}
            className={`flex-1 py-3 rounded-xl border text-center font-medium transition-all ${
              language === 'en'
                ? 'border-secondary bg-secondary/10 text-white'
                : 'border-surfaceBorder bg-surface text-gray-400 hover:text-white'
            }`}
          >
            🇺🇸 {t('English')}
          </button>
          <button
            onClick={() => handleLanguageChange('ar')}
            className={`flex-1 py-3 rounded-xl border text-center font-medium transition-all ${
              language === 'ar'
                ? 'border-secondary bg-secondary/10 text-white'
                : 'border-surfaceBorder bg-surface text-gray-400 hover:text-white'
            }`}
          >
            🇸🇦 {t('Arabic')}
          </button>
        </div>
      </motion.div>

      {/* Notifications */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.15 }}
        className="glass-panel p-5"
      >
        <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
          <Bell size={20} className="text-yellow-400" /> {t('Notifications')}
        </h2>
        <button
          onClick={requestNotificationPermission}
          className="glass-button-secondary w-full py-3"
        >
          {t('Enable Notifications')}
        </button>
      </motion.div>

      {/* Logout */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
      >
        <button
          onClick={handleLogout}
          className="w-full py-3.5 rounded-xl border border-red-500/30 bg-red-500/10 text-red-400 font-medium hover:bg-red-500/20 transition-colors flex items-center justify-center gap-2"
        >
          <LogOut size={18} /> {t('Logout')}
        </button>
      </motion.div>
    </div>
  );
}
