import type { Metadata, Viewport } from 'next';
import { getSiteSearchSettings } from '@/lib/site-search-settings';
import { siteOrigin } from '@/config/site-origin';
import { Providers } from '@/components/providers';
import './globals.css';

export async function generateMetadata(): Promise<Metadata> {
  const { title, description } = await getSiteSearchSettings();
  return {
    metadataBase: new URL(siteOrigin),
    title: { default: title, template: '%s | ' + title },
    description,
  };
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#ffffff',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>
        <a
          href="#main"
          className="sr-only z-50 rounded-md bg-ink-900 px-4 py-3 text-white focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
        >
          본문 바로가기
        </a>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
