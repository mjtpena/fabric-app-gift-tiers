/**
 * App configuration. No React imports here: tools/seed-fabric.mjs loads this file in Node to export seed rows.
 */
import type { Persona } from '@x10/shared/identity';
import type { AppConfig } from '@x10/shared/runtime';

import { defs, type Schema } from './model';
import { seed } from './seed';

export const personas: Persona[] = [
  { sub: 'demo-admin', name: 'Alex Rivera', email: 'alex@example.com', isAdmin: true, role: 'Programme owner' },
  { sub: 'demo-am-a', name: 'Sam Taylor', email: 'sam@example.com', isAdmin: false, role: 'Account manager' },
  { sub: 'demo-am-b', name: 'Jordan Lee', email: 'jordan@example.com', isAdmin: false, role: 'Account manager' },
  { sub: 'demo-viewer', name: 'Morgan Patel', email: 'morgan@example.com', isAdmin: false, role: 'Viewer' },
];

export const config: AppConfig<Schema> = {
  appId: 'gift-tiers',
  title: 'Gift Tiers',
  tagline: 'Client gifting allocation & tier programme',
  accent: 'frost',
  logoPaths: [
    'M12 3v18',
    'M7 8h10',
    'M5 13h14',
    'M3 18h18',
    'M9 21h6',
  ],
  defs,
  personas,
  seed,
  nav: [
    { to: '/', label: 'Étagère', end: true },
    { to: '/observatory', label: 'Observatory' },
    { to: '/almanac', label: 'Almanac' },
    { to: '/ephemeris', label: 'Ephemeris' },
    { to: '/about', label: 'About' },
  ],
};
