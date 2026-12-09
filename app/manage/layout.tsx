import type { Metadata } from 'next';

import '../../styles/industry.css';
import '../../styles/east-shewa.css';
import './admin.css';

/* The admin's own root layout (the public one lives under /[lang]). */

export const metadata: Metadata = {
  title: { default: 'Manage', template: '%s · Manage · East Shewa' },
  robots: { index: false, follow: false },
};

export default function ManageLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
