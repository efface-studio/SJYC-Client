import { cache } from 'react';
import { IS_MOCK } from '@/config/env';
import { apiBaseUrl } from '@/api/base-url';
import { DEFAULT_SETTINGS } from '@/config/site-settings';
import { settingsSchema } from '@/domain/site-settings';
export const getSiteSearchSettings = cache(async () => {
  let title = DEFAULT_SETTINGS.seoTitle,
    description = DEFAULT_SETTINGS.seoDescription;
  if (!IS_MOCK) {
    try {
      const res = await fetch(apiBaseUrl() + '/site/settings', {
        cache: 'no-store',
        signal: AbortSignal.timeout(2500),
      });
      if (res.ok) {
        const doc = await res.json();
        const values = settingsSchema.safeParse(doc?.data?.values);
        if (values.success) {
          title = values.data.seoTitle ?? title;
          description = values.data.seoDescription ?? description;
        }
      }
    } catch {
      /* 서버 정지 시 기본 검색 정보를 표시한다. */
    }
  }
  return { title, description };
});
