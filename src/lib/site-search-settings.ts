import { cache } from 'react';
import { connection } from 'next/server';
import { IS_MOCK } from '@/config/env';
import { apiBaseUrl } from '@/api/base-url';
import { DEFAULT_SETTINGS } from '@/config/site-settings';
import { settingsWriteSchema } from '@/domain/site-settings';

const defaults = { title: DEFAULT_SETTINGS.seoTitle, description: DEFAULT_SETTINGS.seoDescription };
type SearchInfo = typeof defaults;

// 요청별 React 캐시 바깥에는 공개 검색 문구 두 개만 둔다. API 응답, 쿠키, 사용자 설정은 보관하지 않는다.
let snapshot: { url: string; value: SearchInfo; until: number } | undefined;
let pending: { url: string; result: Promise<SearchInfo> } | undefined;

async function load(url: string): Promise<SearchInfo> {
  try {
    const res = await fetch(url, {
      cache: 'no-store',
      credentials: 'omit',
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) return defaults;
    const doc = await res.json();
    const record = settingsWriteSchema.safeParse(doc?.data);
    if (doc?.success !== true || !record.success) return defaults;
    const { seoTitle, seoDescription } = record.data.values;
    const value = { title: seoTitle ?? defaults.title, description: seoDescription ?? defaults.description };
    if (pending?.url === url) snapshot = { url, value, until: Date.now() + 60_000 };
    return value;
  } catch {
    // 오류나 기본값을 캐시하지 않아 API 복구 후 다음 요청부터 반영된다.
    return defaults;
  }
}

export const getSiteSearchSettings = cache(async () => {
  if (IS_MOCK) return defaults;
  // 캐시가 적중해 fetch를 건너뛰는 페이지도 빌드 시 검색 문구가 고정되지 않게 한다.
  await connection();
  const url = apiBaseUrl() + '/site/settings';
  if (snapshot?.url === url && Date.now() < snapshot.until) return snapshot.value;
  if (pending?.url === url) return pending.result;
  const result = load(url);
  pending = { url, result };
  try {
    return await result;
  } finally {
    if (pending?.result === result) pending = undefined;
  }
});
