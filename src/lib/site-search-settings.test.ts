import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS } from '@/config/site-settings';
import { getSiteSearchSettings } from './site-search-settings';

const source = vi.hoisted(() => ({ url: '' }));
vi.mock('next/server', () => ({ connection: async () => undefined }));
vi.mock('@/api/base-url', () => ({ apiBaseUrl: () => source.url }));
vi.mock('@/config/env', () => ({ IS_MOCK: false }));

const ok = (title: string) =>
  Response.json({
    success: true,
    data: { version: 3, values: { seoTitle: title, slogan: '표시하지 않음' } },
  });
const fetchSettings = vi.fn<typeof fetch>();
let counter = 0;
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  source.url = 'https://site.example/api/' + ++counter;
  vi.stubGlobal('fetch', fetchSettings);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  fetchSettings.mockReset();
});

it('다른 렌더 요청의 공개 문구만 합치고 60초 후에 다시 읽는다', async () => {
  fetchSettings.mockResolvedValueOnce(ok('청소년센터')).mockResolvedValueOnce(ok('새 제목'));
  const requests = Array.from({ length: 24 }, () => getSiteSearchSettings());
  const results = await Promise.all(requests);
  expect(fetchSettings).toHaveBeenCalledTimes(1);
  expect(fetchSettings).toHaveBeenCalledWith(
    source.url + '/site/settings',
    expect.objectContaining({ credentials: 'omit' }),
  );
  expect(results.every((value) => value.title === '청소년센터')).toBe(true);
  expect(results[0]).toEqual({ title: '청소년센터', description: DEFAULT_SETTINGS.seoDescription });
  vi.setSystemTime(Date.now() + 59_999);
  expect((await getSiteSearchSettings()).title).toBe('청소년센터');
  vi.setSystemTime(Date.now() + 1);
  expect((await getSiteSearchSettings()).title).toBe('새 제목');
  expect(fetchSettings).toHaveBeenCalledTimes(2);
});

it('오류와 형식이 다른 응답을 저장하지 않고 복구 직후 다시 조회한다', async () => {
  fetchSettings
    .mockRejectedValueOnce(new Error('timeout'))
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(Response.json({ success: true, data: { values: { seoTitle: '잘못된 값' } } }))
    .mockResolvedValueOnce(Response.json({ success: false, data: { version: 1, values: {} } }))
    .mockResolvedValueOnce(ok('정상'));
  for (let i = 0; i < 4; i++) expect((await getSiteSearchSettings()).title).toBe(DEFAULT_SETTINGS.seoTitle);
  expect((await getSiteSearchSettings()).title).toBe('정상');
  expect(fetchSettings).toHaveBeenCalledTimes(5);
});

it('API 주소가 바뀌면 값이 공유되지 않는다', async () => {
  fetchSettings.mockResolvedValueOnce(ok('첫 설정')).mockResolvedValueOnce(ok('둘째 설정'));
  expect((await getSiteSearchSettings()).title).toBe('첫 설정');
  source.url += '/next';
  expect((await getSiteSearchSettings()).title).toBe('둘째 설정');
});
