import { useEffect } from 'react';
import { HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { useGameStore } from './game/store';
import CoverPage from './pages/CoverPage';
import StoryPage from './pages/StoryPage';
import ArchivePage from './pages/ArchivePage';
import AdminPage from './pages/AdminPage';

function ScrollToTop(): null {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export default function App(): JSX.Element {
  const hydrate = useGameStore((s) => s.hydrate);
  const reducedMotion = useGameStore((s) => s.settings.reducedMotion);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('reduce-motion', reducedMotion);
    return () => {
      root.classList.remove('reduce-motion');
    };
  }, [reducedMotion]);

  return (
    <MotionConfig reducedMotion={reducedMotion ? 'always' : 'user'}>
      <HashRouter>
        <ScrollToTop />
        <Routes>
          <Route path="/" element={<CoverPage />} />
          <Route path="/story" element={<StoryPage />} />
          <Route path="/archive" element={<ArchivePage />} />
          <Route path="/research-admin" element={<AdminPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </HashRouter>
    </MotionConfig>
  );
}
