import { expect, it, vi } from 'vitest';
import sitemap from './sitemap';
import { siteOrigin } from '@/config/site-origin';

const list = vi.hoisted(() => ({
  programs: vi.fn(({ page }: { page: number }) => {
    const items =
      page === 1
        ? Array.from({ length: 50 }, (_, i) => ({
            id: String(i),
            status: 'published',
            updatedAt: '2026-11-30',
          }))
        : [
            { id: 'hidden', status: 'draft', updatedAt: '2026-11-30' },
            { id: 'last', status: 'published', updatedAt: '2026-11-30' },
          ];
    return Promise.resolve({ items, total: 52, page, pageSize: 50 });
  }),
  notices: vi.fn(async () => ({ items: [], total: 0, page: 1, pageSize: 50 })),
  clubs: vi.fn(async () => [{ id: 'inactive-club', status: 'inactive' }]),
  spaces: vi.fn(async () => [{ id: '공간 1' }]),
}));
vi.mock('@/config/env', () => ({ IS_MOCK: false }));
vi.mock('@/api/http', () => ({
  httpClient: {
    programs: { list: list.programs },
    notices: { list: list.notices },
    clubs: { list: list.clubs },
    spaces: { list: list.spaces },
  },
}));

it('공개 목록의 마지막 페이지까지 읽고 비공개 자료와 중복 약관 주소는 제외한다', async () => {
  const urls = (await sitemap()).map((entry) => entry.url);
  expect(list.programs).toHaveBeenNthCalledWith(2, { page: 2, pageSize: 50 });
  expect(urls).toContain(siteOrigin + '/programs/last');
  expect(urls).toContain(siteOrigin + '/spaces/' + encodeURIComponent('공간 1'));
  expect(urls).not.toContain(siteOrigin + '/programs/hidden');
  expect(urls).not.toContain(siteOrigin + '/clubs/inactive-club');
  expect(urls.filter((url) => url.includes('/policies/'))).toEqual([siteOrigin + '/policies/privacy']);
});

it('공개 API가 실패하면 불완전한 사이트맵을 정상 응답으로 발행하지 않는다', async () => {
  list.notices.mockRejectedValueOnce(new Error('upstream unavailable'));
  await expect(sitemap()).rejects.toThrow('upstream unavailable');
});
