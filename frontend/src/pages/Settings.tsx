import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAppStore } from '../store/useAppStore.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { Sun, Moon, Globe, Bell, LogOut, User } from 'lucide-react';

export default function Settings() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { theme, language, setTheme, setLanguage } = useAppStore();
  const { user, signOut } = useAuth();

  const handleLogout = async () => {
    await signOut();
    navigate('/login', { replace: true });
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
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-full bg-primary/20 border border-primary/40 flex items-center justify-center text-2xl font-bold text-primary-light">
            {user?.email?.[0]?.toUpperCase() || user?.phone?.[0] || '?'}
          </div>
          <div>
            <p className="font-medium text-white">{user?.email || user?.phone || 'User'}</p>
            <p className="text-sm text-gray-500">ID: {user?.id?.slice(0, 8) || '—'}...</p>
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
