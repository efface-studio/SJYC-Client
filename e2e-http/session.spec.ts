import { expect, test } from '@playwright/test';
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from '../src/api/mock/seed';

const api = 'http://127.0.0.1:4191/api/v1';

test('브라우저가 실제 API로 프로그램을 조회하고 회원 세션을 복원한다', async ({ page }) => {
  const programsResponse = page.waitForResponse(
    (response) =>
      response.request().method() === 'GET' &&
      new URL(response.url()).origin === new URL(api).origin &&
      new URL(response.url()).pathname === '/api/v1/programs',
  );
  await page.goto('/programs?view=list');
  const programs = await programsResponse;
  expect(programs.status()).toBe(200);
  const { data } = await programs.json();
  expect(data.items.length).toBeGreaterThan(0);
  await expect(page.getByRole('link', { name: data.items[0].title, exact: false }).first()).toBeVisible();

  const member = DEMO_ACCOUNTS.find((account) => account.label === '일반 회원')!;
  await page.goto('/login?next=/my');
  await page.getByLabel('이메일').fill(member.email);
  await page.locator('input[name="password"]').fill(DEMO_PASSWORD);
  const login = page.waitForResponse(
    (res) => res.url() === api + '/auth/login' && res.request().method() === 'POST',
  );
  await page.getByRole('button', { name: '로그인', exact: true }).click();
  expect((await login).status()).toBe(200);
  await expect(page).toHaveURL(/\/my\/?$/);
  const session = page.waitForResponse(
    (res) => res.url() === api + '/auth/session?audience=user' && res.request().method() === 'GET',
  );
  await page.reload();
  const restored = await session;
  expect(restored.status()).toBe(200);
  expect(await restored.json()).toMatchObject({ success: true, data: { user: { email: member.email } } });
});
