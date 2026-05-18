import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAppStore } from '../store/useAppStore';
import { useAuth } from '../context/AuthContext';
import { messaging, isFirebaseFallback } from '../lib/firebase';
import { getToken } from 'firebase/messaging';
import { Sun, Moon, Globe, Bell, LogOut, User, Camera, Loader2, CheckCircle2, XCircle } from 'lucide-react';

const compressImage = (file: File, maxWidth = 300, maxHeight = 300, quality = 0.85): Promise<Blob> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target?.result as string;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;

        // Scale maintaining aspect ratio
        if (width > height) {
          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }
        } else {
          if (height > maxHeight) {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(file);
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob((blob) => {
          if (blob) {
            resolve(blob);
          } else {
            resolve(file);
          }
        }, 'image/jpeg', quality);
      };
      img.onerror = (err) => reject(err);
    };
    reader.onerror = (err) => reject(err);
  });
};

export default function Settings() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { theme, language, setTheme, setLanguage } = useAppStore();
  const { user, token, signOut } = useAuth();
  const [uploading, setUploading] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(user?.photoURL || null);
  const [fullName, setFullName] = useState(user?.displayName || '');
  const [notificationStatus, setNotificationStatus] = useState<'idle' | 'loading' | 'success' | 'denied' | 'unsupported'>('idle');
  const [notificationMessage, setNotificationMessage] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState(false);

  useEffect(() => {
    if (user?.photoURL) setAvatarUrl(user.photoURL);
    if (user?.displayName) setFullName(user.displayName);
  }, [user]);

  // Check if notifications are already enabled
  useEffect(() => {
    if ('Notification' in window && Notification.permission === 'granted') {
      setNotificationStatus('success');
      setNotificationMessage(t('Notifications are already enabled!'));
    }
  }, [t]);

  const handleLogout = async () => {
    await signOut();
    navigate('/login', { replace: true });
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setUploading(true);
      setUploadError(null);
      setUploadSuccess(false);
      if (!token) {
        setUploadError(t('You must be logged in to upload a photo.'));
        return;
      }

      // High-performance image compression before uploading
      const compressedBlob = await compressImage(file).catch((err) => {
        console.warn('Frontend image compression failed, falling back to original:', err);
        return file;
      });

      const formData = new FormData();
      formData.append('avatar', compressedBlob, 'avatar.jpg');
      const backendUrl = import.meta.env.VITE_BACKEND_URL || 'http://localhost:3000';
      const response = await fetch(`${backendUrl}/api/user/upload-avatar`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
        body: formData
      });
      if (!response.ok) {
        const err = await response.json().catch(() => ({ error: 'Upload failed' }));
        setUploadError(err.error || t('Failed to upload avatar.'));
        return;
      }
      const data = await response.json();
      if (data.avatarUrl) {
        setAvatarUrl(data.avatarUrl);
        setUploadSuccess(true);
        setTimeout(() => setUploadSuccess(false), 3000);
      }
    } catch (err: any) {
      console.error('Failed to upload avatar:', err);
      if (err.message?.includes('fetch')) {
        setUploadError(t('Cannot reach the server. Make sure the backend is running.'));
      } else {
        setUploadError(t('Failed to upload photo. Please try again.'));
      }
    } finally {
      setUploading(false);
    }
  };

  const handleLanguageChange = (lang: 'en' | 'ar') => {
    setLanguage(lang);
    i18n.changeLanguage(lang);
  };

  const requestNotificationPermission = async () => {
    if (!('Notification' in window)) {
      setNotificationStatus('unsupported');
      setNotificationMessage(t('Notifications are not supported in this browser.'));
      return;
    }

    setNotificationStatus('loading');

    try {
      const permission = await Notification.requestPermission();

      if (permission === 'granted') {
        setNotificationStatus('success');
        setNotificationMessage(t('Notifications enabled successfully! You will receive task reminders.'));

        // If Firebase is available, get FCM token and save to backend
        if (!isFirebaseFallback && messaging && token) {
          try {
            const vapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY;
            
            // Register our custom service worker for FCM
            const swReg = await navigator.serviceWorker.register('/firebase-messaging-sw.js');
            
            const fcmToken = await getToken(messaging, {
              vapidKey,
              serviceWorkerRegistration: swReg,
            });

            if (fcmToken) {
              // Save FCM token to backend
              const backendUrl = import.meta.env.VITE_BACKEND_URL || 'http://localhost:3000';
              await fetch(`${backendUrl}/api/user/fcm-token`, {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ fcmToken })
              });
              console.log('FCM token registered successfully');
            }
          } catch (fcmError) {
            console.warn('FCM token registration failed (notifications still work in foreground):', fcmError);
          }
        }
      } else {
        setNotificationStatus('denied');
        setNotificationMessage(t('Permission denied. Click the padlock icon in your browser URL bar → Notifications → Allow, then try again.'));
      }
    } catch (err) {
      console.error('Notification permission error:', err);
      setNotificationStatus('denied');
      setNotificationMessage(t('Failed to enable notifications. Please check browser settings.'));
    }
  };

  const notificationButtonLabel = () => {
    switch (notificationStatus) {
      case 'loading': return t('Requesting permission...');
      case 'success': return t('Notifications Enabled ✓');
      default: return t('Enable Notifications');
    }
  };

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <header>
        <h1 className="text-3xl font-bold text-white">{t('Settings')}</h1>
      </header>

      {/* Profile */}
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="glass-panel p-5">
        <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
          <User size={20} className="text-primary-light" /> {t('Profile')}
        </h2>
        <div className="flex items-center gap-6">
          <div className="relative group shrink-0">
            <div className="w-20 h-20 rounded-full bg-primary/20 border border-primary/40 flex items-center justify-center text-3xl font-bold text-primary-light overflow-hidden shrink-0">
              {avatarUrl ? (
                <img
                  src={avatarUrl.startsWith('http') ? avatarUrl : `${import.meta.env.VITE_BACKEND_URL || 'http://localhost:3000'}${avatarUrl}`}
                  alt="Profile"
                  className="w-full h-full object-cover shrink-0"
                />
              ) : (
                fullName?.[0]?.toUpperCase() || user?.email?.[0]?.toUpperCase() || '?'
              )}
              {uploading && (
                <div className="absolute inset-0 bg-background/60 flex items-center justify-center rounded-full">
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
            <p className="text-xl font-bold text-white">{fullName || user?.email || user?.phoneNumber || 'User'}</p>
            <p className="text-sm text-gray-500">{user?.email || user?.phoneNumber}</p>
            <p className="text-xs text-gray-600 mt-1">ID: {user?.uid?.slice(0, 8) || '—'}...</p>
            {uploadSuccess && <p className="text-xs text-green-400 mt-1">✓ Photo updated!</p>}
            {uploadError && <p className="text-xs text-red-400 mt-1">{uploadError}</p>}
          </div>
        </div>
      </motion.div>

      {/* Theme */}
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }} className="glass-panel p-5">
        <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
          {theme === 'dark' ? <Moon size={20} className="text-primary-light" /> : <Sun size={20} className="text-yellow-400" />}
          {t('Theme')}
        </h2>
        <div className="flex gap-3">
          <button
            onClick={() => setTheme('dark')}
            className={`flex-1 py-3 rounded-xl border text-center font-medium transition-all ${
              theme === 'dark' ? 'border-primary bg-primary/20 text-white' : 'border-surfaceBorder bg-surface text-gray-400 hover:text-white'
            }`}
          >
            🌙 {t('Dark')}
          </button>
          <button
            onClick={() => setTheme('light')}
            className={`flex-1 py-3 rounded-xl border text-center font-medium transition-all ${
              theme === 'light' ? 'border-primary bg-primary/20 text-white' : 'border-surfaceBorder bg-surface text-gray-400 hover:text-white'
            }`}
          >
            ☀️ {t('Light')}
          </button>
        </div>
      </motion.div>

      {/* Language */}
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="glass-panel p-5">
        <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
          <Globe size={20} className="text-secondary" /> {t('Language')}
        </h2>
        <div className="flex gap-3">
          <button
            onClick={() => handleLanguageChange('en')}
            className={`flex-1 py-3 rounded-xl border text-center font-medium transition-all ${
              language === 'en' ? 'border-secondary bg-secondary/10 text-white' : 'border-surfaceBorder bg-surface text-gray-400 hover:text-white'
            }`}
          >
            🇺🇸 {t('English')}
          </button>
          <button
            onClick={() => handleLanguageChange('ar')}
            className={`flex-1 py-3 rounded-xl border text-center font-medium transition-all ${
              language === 'ar' ? 'border-secondary bg-secondary/10 text-white' : 'border-surfaceBorder bg-surface text-gray-400 hover:text-white'
            }`}
          >
            🇸🇦 {t('Arabic')}
          </button>
        </div>
      </motion.div>

      {/* Notifications */}
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className="glass-panel p-5">
        <h2 className="text-lg font-semibold mb-2 flex items-center gap-2">
          <Bell size={20} className="text-yellow-400" /> {t('Notifications')}
        </h2>
        <p className="text-sm text-gray-400 mb-4">
          {t('Enable push notifications to receive task reminders on your device, even when the app is closed.')}
        </p>
        <button
          onClick={requestNotificationPermission}
          disabled={notificationStatus === 'loading' || notificationStatus === 'success'}
          className={`w-full py-3 rounded-xl border font-medium flex items-center justify-center gap-2 transition-all disabled:cursor-not-allowed ${
            notificationStatus === 'success'
              ? 'border-green-500/50 bg-green-500/10 text-green-400'
              : notificationStatus === 'denied'
              ? 'border-red-500/50 bg-red-500/10 text-red-400 hover:bg-red-500/20'
              : 'glass-button-secondary'
          }`}
        >
          {notificationStatus === 'loading' && <Loader2 size={16} className="animate-spin" />}
          {notificationStatus === 'success' && <CheckCircle2 size={16} />}
          {notificationStatus === 'denied' && <XCircle size={16} />}
          {notificationButtonLabel()}
        </button>
        {notificationMessage && (
          <motion.p
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            className={`mt-3 text-sm text-center ${
              notificationStatus === 'success' ? 'text-green-400' :
              notificationStatus === 'denied' ? 'text-red-400' : 'text-gray-400'
            }`}
          >
            {notificationMessage}
          </motion.p>
        )}
      </motion.div>

      {/* Logout */}
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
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
