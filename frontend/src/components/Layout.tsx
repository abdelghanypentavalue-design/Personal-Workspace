import { Outlet, Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LayoutDashboard, CalendarPlus, Settings, BarChart3 } from 'lucide-react';
import ThemeToggle from './ThemeToggle.tsx';
import LanguageSwitcher from './LanguageSwitcher.tsx';
import { motion } from 'framer-motion';

export default function Layout() {
  const { t } = useTranslation();
  const location = useLocation();

  const navItems = [
    { path: '/dashboard', label: t('Dashboard'), icon: LayoutDashboard },
    { path: '/daily-setup', label: t('Daily Setup'), icon: CalendarPlus },
    { path: '/reports', label: t('Reports'), icon: BarChart3 },
    { path: '/settings', label: t('Settings'), icon: Settings },
  ];

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-background relative overflow-hidden">
      {/* Ambient background glow */}
      <div className="fixed top-0 right-0 w-[500px] h-[500px] bg-primary/10 rounded-full blur-[150px] pointer-events-none" />
      <div className="fixed bottom-0 left-0 w-[400px] h-[400px] bg-secondary/5 rounded-full blur-[120px] pointer-events-none" />

      {/* Sidebar (Desktop) / Bottom Nav (Mobile) */}
      <nav className="glass-panel m-3 p-3 flex md:flex-col justify-between items-center z-20 md:w-20 lg:w-60 fixed bottom-0 left-0 right-0 md:sticky md:top-0 md:h-screen md:bottom-auto">
        {/* Logo */}
        <div className="hidden md:flex items-center justify-center mb-6 pt-2 w-full">
          <h1 className="text-lg font-bold bg-clip-text text-transparent bg-gradient-to-r from-primary-light to-secondary truncate">
            <span className="lg:hidden text-2xl">✦</span>
            <span className="hidden lg:inline">Personal Workspace</span>
          </h1>
        </div>

        {/* Nav Items */}
        <div className="flex md:flex-col gap-2 w-full justify-around md:justify-start flex-1">
          {navItems.map((item) => {
            const isActive = location.pathname === item.path;
            const Icon = item.icon;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`relative flex items-center justify-center lg:justify-start gap-3 p-3 rounded-xl transition-all duration-300 group ${
                  isActive ? 'text-white' : 'text-gray-500 hover:text-gray-300'
                }`}
              >
                {isActive && (
                  <motion.div
                    layoutId="activeTab"
                    className="absolute inset-0 bg-primary/20 border border-primary/40 rounded-xl"
                    initial={false}
                    transition={{ type: 'spring', stiffness: 350, damping: 30 }}
                  />
                )}
                <Icon size={22} className="relative z-10 shrink-0" />
                <span className="hidden lg:block relative z-10 text-sm font-medium truncate">{item.label}</span>
              </Link>
            );
          })}
        </div>

        {/* Bottom controls */}
        <div className="flex md:flex-col gap-2 items-center pb-2">
          <ThemeToggle />
          <LanguageSwitcher />
        </div>
      </nav>

      {/* Main Content */}
      <main className="flex-1 p-4 md:p-8 pb-24 md:pb-8 relative z-10 min-h-screen">
        <motion.div
          key={location.pathname}
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="max-w-5xl mx-auto"
        >
          <Outlet />
        </motion.div>
      </main>
    </div>
  );
}
