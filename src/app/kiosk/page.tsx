import type { Metadata } from 'next';
import { Kiosk } from '@/features/kiosk/kiosk';
import '@/features/kiosk/kiosk.css';
export const metadata: Metadata = { title: '센터 키오스크', robots: { index: false, follow: false } };
export default function Page() {
  return <Kiosk />;
}
