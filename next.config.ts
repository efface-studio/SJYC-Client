import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // 브라우저와 검색 로봇 모두 첫 HTML의 head에서 검색 정보를 읽을 수 있게 한다.
  htmlLimitedBots: /.*/,
  ...(process.env.SJYC_RELEASE_BUILD === '1' ? { output: 'standalone' as const } : {}),
  // 개발 표시기가 모바일 하단 탭바를 가린다 (오류 오버레이는 그대로 표시됨)
  devIndicators: false,
  poweredByHeader: false,
  async redirects() {
    return [
      {
        source: '/:path*',
        has: [
          { type: 'host', value: 'sjyc\\.efface\\.dev' },
          { type: 'header', key: 'x-forwarded-proto', value: 'http' },
        ],
        destination: 'https://sjyc.efface.dev/:path*',
        permanent: true,
      },
    ];
  },
  async headers() {
    const privateRoutes = [
      '/admin/:path*',
      '/kiosk',
      '/my/:path*',
      '/login',
      '/signup/:path*',
      '/password/:path*',
      '/oauth/:path*',
      '/notifications',
      '/qna/:id',
      '/programs/:id/apply',
    ];
    return [
      ...privateRoutes.map((source) => ({
        source,
        headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }],
      })),
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
      {
        source: '/kiosk',
        headers: [{ key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=()' }],
      },
    ];
  },
};

export default nextConfig;
