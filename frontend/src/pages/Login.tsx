import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  signInWithPopup,
  GoogleAuthProvider,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  type ConfirmationResult
} from 'firebase/auth';
import { auth } from '../lib/firebase';
import { Sparkles, ArrowRight, Phone, Shield } from 'lucide-react';

export default function Login() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState<'main' | 'phone' | 'otp'>('main');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmationResult, setConfirmationResult] = useState<ConfirmationResult | null>(null);

  useEffect(() => {
    if (!auth) return;
    try {
      // @ts-ignore
      window.recaptchaVerifier = new RecaptchaVerifier(auth, 'recaptcha-container', {
        size: 'invisible',
        callback: () => {}
      });
    } catch (e) {
      // RecaptchaVerifier may already be initialized
    }
  }, []);

  const handleGoogleLogin = async () => {
    try {
      setLoading(true);
      setError(null);
      if (!auth) {
        setTimeout(() => navigate('/dashboard'), 500);
        return;
      }
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
      navigate('/dashboard');
    } catch (err: any) {
      console.error('Google Login Error:', err);
      if (err.code === 'auth/popup-closed-by-user') {
        setError(t('Sign-in popup was closed. Please try again.'));
      } else {
        setError(err.message);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phone) return;
    try {
      setLoading(true);
      setError(null);
      if (!auth) {
        setTimeout(() => setStep('otp'), 500);
        return;
      }
      // @ts-ignore
      const appVerifier = window.recaptchaVerifier;
      const confirmation = await signInWithPhoneNumber(auth, phone, appVerifier);
      setConfirmationResult(confirmation);
      setStep('otp');
    } catch (err: any) {
      console.error('Send OTP Error:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otp) return;
    if (!auth) {
      setLoading(true);
      setTimeout(() => navigate('/dashboard'), 500);
      return;
    }
    if (!confirmationResult) return;
    try {
      setLoading(true);
      setError(null);
      await confirmationResult.confirm(otp);
      navigate('/dashboard');
    } catch (err: any) {
      console.error('Verify OTP Error:', err);
      setError(t('Invalid OTP code. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4 relative overflow-hidden">
      <div id="recaptcha-container"></div>

      {/* Animated background orbs */}
      <motion.div
        animate={{ x: [0, 30, -20, 0], y: [0, -30, 20, 0], scale: [1, 1.1, 0.95, 1] }}
        transition={{ duration: 15, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute top-[15%] left-[20%] w-[500px] h-[500px] bg-primary/15 rounded-full blur-[120px] pointer-events-none"
      />
      <motion.div
        animate={{ x: [0, -25, 15, 0], y: [0, 25, -30, 0], scale: [1, 0.9, 1.1, 1] }}
        transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute bottom-[10%] right-[15%] w-[400px] h-[400px] bg-secondary/10 rounded-full blur-[120px] pointer-events-none"
      />
      <motion.div
        animate={{ x: [0, 15, -10, 0], y: [0, -15, 25, 0] }}
        transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute top-[60%] left-[60%] w-[300px] h-[300px] bg-violet-600/10 rounded-full blur-[100px] pointer-events-none"
      />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: 'easeOut' }}
        className="w-full max-w-md relative z-10"
      >
        {/* Logo & Header */}
        <div className="text-center mb-8">
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 200, damping: 15, delay: 0.2 }}
            className="w-20 h-20 mx-auto mb-5 rounded-2xl bg-gradient-to-br from-primary to-violet-600 flex items-center justify-center shadow-lg shadow-primary/30"
          >
            <Sparkles size={36} className="text-white" />
          </motion.div>
          <motion.h1
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="text-3xl font-bold text-white mb-2"
          >
            Personal Workspace
          </motion.h1>
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.4 }}
            className="text-gray-400"
          >
            {t('AI-powered productivity, built for you')}
          </motion.p>
        </div>

        {/* Main Card */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.5, duration: 0.4 }}
          className="glass-panel p-8 backdrop-blur-xl"
        >
          {error && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              className="mb-5 p-3 bg-red-500/15 border border-red-500/30 rounded-xl text-red-300 text-sm text-center"
            >
              {error}
            </motion.div>
          )}

          {step === 'main' && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="space-y-4"
            >
              {/* Google Login */}
              <button
                onClick={handleGoogleLogin}
                disabled={loading}
                className="w-full py-3.5 rounded-xl border border-surfaceBorder bg-surface/50 hover:bg-surface hover:border-primary/30 text-white font-medium flex items-center justify-center gap-3 transition-all duration-200 disabled:opacity-50 group"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"/>
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                </svg>
                {loading ? t('Signing in...') : t('Continue with Google')}
                {!loading && <ArrowRight size={16} className="opacity-0 -ml-4 group-hover:opacity-100 group-hover:ml-0 transition-all duration-200" />}
              </button>

              {/* Divider */}
              <div className="relative flex items-center py-1">
                <div className="flex-grow border-t border-surfaceBorder/50"></div>
                <span className="flex-shrink-0 mx-4 text-gray-600 text-xs uppercase tracking-wider">{t('or')}</span>
                <div className="flex-grow border-t border-surfaceBorder/50"></div>
              </div>

              {/* Phone Login */}
              <button
                onClick={() => setStep('phone')}
                className="w-full py-3.5 rounded-xl border border-surfaceBorder bg-surface/30 hover:bg-surface/50 hover:border-primary/30 text-gray-300 font-medium flex items-center justify-center gap-3 transition-all duration-200 group"
              >
                <Phone size={18} className="text-primary-light" />
                {t('Sign in with Phone')}
                <ArrowRight size={16} className="opacity-0 -ml-4 group-hover:opacity-100 group-hover:ml-0 transition-all duration-200" />
              </button>
            </motion.div>
          )}

          {step === 'phone' && (
            <motion.form
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              onSubmit={handleSendOtp}
              className="space-y-4"
            >
              <div>
                <label className="text-sm text-gray-400 mb-1.5 block">{t('Phone Number')}</label>
                <input
                  type="tel"
                  placeholder="+20 123 456 7890"
                  className="glass-input text-lg"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  autoFocus
                  required
                />
                <p className="text-xs text-gray-600 mt-1.5">{t('Include country code (e.g. +20 for Egypt)')}</p>
              </div>
              <button
                type="submit"
                disabled={loading || !phone}
                className="glass-button w-full py-3.5 disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {loading ? (
                  <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> {t('Sending...')}</>
                ) : (
                  <><Shield size={16} /> {t('Send Verification Code')}</>
                )}
              </button>
              <button
                type="button"
                onClick={() => { setStep('main'); setError(null); }}
                className="text-sm text-gray-500 w-full text-center hover:text-white transition-colors"
              >
                ← {t('Back')}
              </button>
            </motion.form>
          )}

          {step === 'otp' && (
            <motion.form
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              onSubmit={handleVerifyOtp}
              className="space-y-4"
            >
              <div className="text-center mb-2">
                <div className="w-14 h-14 mx-auto mb-3 rounded-full bg-green-500/10 border border-green-500/30 flex items-center justify-center">
                  <Shield size={24} className="text-green-400" />
                </div>
                <p className="text-sm text-gray-400">{t('Enter the 6-digit code sent to')}</p>
                <p className="text-white font-medium">{phone}</p>
              </div>
              <input
                type="text"
                placeholder="• • • • • •"
                className="glass-input text-center tracking-[0.5em] text-2xl font-bold"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                maxLength={6}
                autoFocus
                required
              />
              <button
                type="submit"
                disabled={loading || otp.length < 6}
                className="glass-button w-full py-3.5 disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {loading ? (
                  <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> {t('Verifying...')}</>
                ) : (
                  <>{t('Verify & Sign In')} <ArrowRight size={16} /></>
                )}
              </button>
              <button
                type="button"
                onClick={() => { setStep('phone'); setOtp(''); setError(null); }}
                className="text-sm text-gray-500 w-full text-center hover:text-white transition-colors"
              >
                ← {t('Use different number')}
              </button>
            </motion.form>
          )}
        </motion.div>

        {/* Footer */}
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.7 }}
          className="text-center text-xs text-gray-600 mt-6"
        >
          {t('Your data is securely stored with Firebase')} 🔒
        </motion.p>
      </motion.div>
    </div>
  );
}
