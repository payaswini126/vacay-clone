import { StrictMode, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { Landing } from './pages/Landing';
import { Planner } from './pages/Planner';
import { Stretch } from './pages/Stretch';
import { Settings } from './pages/Settings';
import { NotFound } from './pages/NotFound';
import { Nav } from './components/Nav';
import { useLenis } from './motion';
import './base.css';
import './styles.css';

function ScrollManager() {
  useLenis();
  const { pathname, hash } = useLocation();
  useEffect(() => { if (!hash) window.scrollTo(0, 0); }, [pathname, hash]);
  return null;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <ScrollManager />
      <a href="#main" className="skip">Skip to content</a>
      <Nav />
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/app" element={<Planner />} />
        <Route path="/app/stretch" element={<Stretch />} />
        <Route path="/app/settings" element={<Settings />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  </StrictMode>,
);
