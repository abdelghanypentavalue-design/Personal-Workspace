import { useAppStore } from '../store/useAppStore.ts';
import { useTranslation } from 'react-i18next';
import { Globe } from 'lucide-react';
import { motion } from 'framer-motion';

export default function LanguageSwitcher() {
  const { language, setLanguage } = useAppStore();
  const { i18n } = useTranslation();

  const toggleLanguage = () => {
    const newLang = language === 'en' ? 'ar' : 'en';
    setLanguage(newLang);
    i18n.changeLanguage(newLang);
  };

  return (
    <motion.button
      whileTap={{ scale: 0.9 }}
      onClick={toggleLanguage}
      className="p-2.5 rounded-xl bg-surface border border-surfaceBorder flex items-center gap-1.5 transition-colors hover:border-secondary/50"
      aria-label="Switch Language"
    >
      <Globe size={18} className="text-secondary" />
      <span className="text-xs font-bold">{language === 'en' ? 'ع' : 'EN'}</span>
    </motion.button>
  );
}
