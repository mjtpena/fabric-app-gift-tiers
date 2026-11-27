import { Route, Routes } from 'react-router-dom';

import { AboutPage } from './pages/AboutPage';
import { AlmanacPage } from './pages/AlmanacPage';
import { EphemerisPage } from './pages/EphemerisPage';
import { HomePage } from './pages/HomePage';
import { ObservatoryPage } from './pages/ObservatoryPage';

export function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/observatory" element={<ObservatoryPage />} />
      <Route path="/almanac" element={<AlmanacPage />} />
      <Route path="/ephemeris" element={<EphemerisPage />} />
      <Route path="/about" element={<AboutPage />} />
    </Routes>
  );
}
