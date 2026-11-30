import type { MetadataRoute } from 'next';
import { httpClient } from '@/api/http';
import { IS_MOCK } from '@/config/env';
import type { Page } from '@/domain/types';
import { profileTopics } from './(site)/about/profile-topics';
import { sections } from '@/lib/seo';
import { siteOrigin } from '@/config/site-origin';

export const dynamic = 'force-dynamic';

async function allPages<T>(list: (query: { page: number; pageSize: number }) => Promise<Page<T>>) {
  const items: T[] = [];
  for (let page = 1; ; page++) {
    const batch = await list({ page, pageSize: 50 });
    items.push(...batch.items);
    if (!batch.items.length || items.length >= batch.total) return items;
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const paths = [
    '/',
    ...Object.keys(sections),
    ...profileTopics.map((t) => '/about/' + t.slug),
    '/policies/privacy',
  ];
  const entries: MetadataRoute.Sitemap = paths.map((path) => ({ url: new URL(path, siteOrigin).href }));
  if (IS_MOCK) return entries;
  const [programs, notices, clubs, spaces] = await Promise.all([
    allPages(httpClient.programs.list),
    allPages(httpClient.notices.list),
    httpClient.clubs.list(),
    httpClient.spaces.list(),
  ]);
  const detail = (section: string, id: string) =>
    new URL('/' + section + '/' + encodeURIComponent(id), siteOrigin).href;
  return [
    ...entries,
    ...programs
      .filter((p) => p.status === 'published')
      .map((p) => ({ url: detail('programs', p.id), lastModified: p.updatedAt })),
    ...notices
      .filter((n) => n.status === 'published')
      .map((n) => ({ url: detail('notices', n.id), lastModified: n.updatedAt })),
    ...clubs.filter((c) => c.status === 'active').map((c) => ({ url: detail('clubs', c.id) })),
    ...spaces.map((s) => ({ url: detail('spaces', s.id) })),
  ];
}
