import { BookOpen, Compass, FileSpreadsheet, Gift, Info } from 'lucide-react';

import { mountApp } from '@x10/shared/runtime';

import { App } from './App';
import { config } from './app.config';
import './index.css';

const icons: Record<string, typeof Gift> = {
  '/': Gift,
  '/observatory': Compass,
  '/almanac': BookOpen,
  '/ephemeris': FileSpreadsheet,
  '/about': Info,
};

const nav = config.nav.map((item) => {
  const Icon = icons[item.to];
  return {
    ...item,
    icon: Icon ? <Icon className="w-4 h-4" /> : undefined,
  };
});

mountApp({ ...config, nav }, <App />);
