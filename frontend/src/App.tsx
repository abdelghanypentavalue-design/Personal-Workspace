import { Routes, Route, Navigate } from 'react-router-dom';
import { useEffect } from 'react';
import Layout from './components/Layout.tsx';
import Dashboard from './pages/Dashboard.tsx';
import Login from './pages/Login.tsx';
import DailySetup from './pages/DailySetup.tsx';
import Reports from './pages/Reports.tsx';
import Settings from './pages/Settings.tsx';
import { useAuth } from './context/AuthContext.tsx';
import { useAppStore } from './store/useAppStore.ts';

function App() {
  const { session, loading } = useAuth();
  const language = useAppStore(state => state.language);
  const theme = useAppStore(state => state.theme);

  useEffect(() => {
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [theme]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <Routes>
      {/* Public Route */}
      <Route 
        path="/login" 
        element={!session ? <Login /> : <Navigate to="/dashboard" replace />} 
      />
      
      {/* Protected Routes */}
      <Route element={session ? <Layout /> : <Navigate to="/login" replace />}>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/daily-setup" element={<DailySetup />} />
        <Route path="/reports" element={<Reports />} />
        <Route path="/settings" element={<Settings />} />
      </Route>
    </Routes>
  );
}

export default App;
