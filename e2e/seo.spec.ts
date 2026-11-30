import { expect, test } from '@playwright/test';
import { siteOrigin } from '../src/config/site-origin';

test('공개 페이지에는 고유한 제목과 대표 URL, 공유 설명이 있다', async ({ page }) => {
  await page.goto('/programs?category=example');
  await expect(page).toHaveTitle(/프로그램 \| /);
  await expect(page.locator('title')).toHaveCount(1);
  await expect(page.locator('head meta[name="description"]')).toHaveAttribute('content', /프로그램/);
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', siteOrigin + '/programs');
  await expect(page.locator('head meta[property="og:description"]')).toHaveAttribute('content', /프로그램/);
  await page.goto('/policies/terms');
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', siteOrigin + '/policies/privacy');
});

test('사이트맵에는 공개 경로만 싣고 개인 화면에는 색인 제외 헤더를 보낸다', async ({ request }) => {
  const robots = await request.get('/robots.txt');
  expect(await robots.text()).toContain('Sitemap: ' + siteOrigin + '/sitemap.xml');
  const sitemap = await request.get('/sitemap.xml');
  expect(sitemap.ok()).toBeTruthy();
  const xml = await sitemap.text();
  expect(xml).toContain('<loc>' + siteOrigin + '/notices</loc>');
  for (const path of ['/login', '/admin/login', '/my', '/qna/new', '/programs/example/apply']) {
    const page = await request.get(path);
    expect(page.headers()['x-robots-tag']).toContain('noindex');
    expect(xml).not.toContain('<loc>' + siteOrigin + path + '</loc>');
  }
});
