// @vitest-environment node
import { spawnSync } from 'node:child_process';
import {
  mkdtempSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import worker, { isPublicAsset } from '../../deploy/static/worker';

const origin = 'https://sjyc.efface.dev';
const base = '/_next/static/';
const script = base + 'chunks/0123456789abc.js';
const style = base + 'chunks/123456789abcd.css';
const font = base + 'media/PretendardVariable.subset.4.123456789abcd.woff2';

afterEach(() => vi.unstubAllGlobals());

describe('운영 정적 파일 준비', () => {
  it('해시가 붙은 JS, CSS, 폰트만 복사하며 기존 준비 디렉터리는 덮어쓰지 않는다', () => {
    const temp = mkdtempSync(join(tmpdir(), 'sjyc-static-'));
    const source = join(temp, 'release');
    const output = join(temp, '.next/edge-static');
    const prepare = () =>
      spawnSync(process.execPath, [resolve('deploy/static/prepare.mjs'), source], { cwd: temp });
    const src = (name: string) => join(source, '.next', name.slice('/_next/'.length));
    try {
      for (const dir of ['chunks', 'media']) mkdirSync(src(base + dir), { recursive: true });
      expect(prepare().status).not.toBe(0);
      for (const file of [
        script,
        style,
        font,
        script + '.map',
        base + 'media/test.ts',
        base + 'chunks/config.js',
      ]) {
        writeFileSync(src(file), file);
      }
      symlinkSync(src(script), src(base + 'chunks/123456789abcd.js'));
      expect(prepare().status).toBe(0);
      expect(readdirSync(join(output, base, 'chunks')).sort()).toEqual([
        '0123456789abc.js',
        '123456789abcd.css',
      ]);
      expect(readdirSync(join(output, base, 'media'))).toHaveLength(1);
      for (const file of [script, style, font]) expect(readFileSync(join(output, file), 'utf8')).toBe(file);
      expect(readFileSync(join(output, '_headers'), 'utf8')).toContain('X-Content-Type-Options: nosniff');
      expect(prepare().status).not.toBe(0);
    } finally {
      rmSync(temp, { recursive: true, force: true });
    }
  });

  it('두 정적 경로 외에 웹 화면이나 API를 등록하지 않는다', () => {
    const config = JSON.parse(readFileSync('deploy/static/wrangler.json', 'utf8'));
    expect(config.routes).toEqual(
      ['chunks', 'media'].map((group) => ({
        pattern: origin + base + group + '/*',
        zone_name: 'efface.dev',
      })),
    );
    expect(config.assets.run_worker_first).toBe(false);
    expect(config.workers_dev || config.preview_urls).toBe(false);
  });
});

describe('이전 빌드 파일 요청', () => {
  it.each([script, style, font, base + 'chunks/turbopack-worker-1hrsqshz0gfey.js'])(
    '공개 파일 %s를 구분한다',
    (name) => {
      expect(isPublicAsset(name)).toBe(true);
    },
  );

  it('첫 404 뒤에는 쿠키와 쿼리를 제외하고 실제 파일을 받아 전달한다', async () => {
    const request = new Request(origin + script + '?v=2', { headers: { cookie: 'example=1' } });
    const response = new Response('file');
    const send = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response('missing', { status: 404 }))
      .mockResolvedValueOnce(response);
    vi.stubGlobal('fetch', send);
    expect(await worker.fetch(request)).toBe(response);
    expect(send.mock.calls[0]?.[0]).toBe(request);
    const retry = send.mock.calls[1]?.[0];
    expect(retry instanceof Request && retry.url).toBe(origin + script);
    expect(retry instanceof Request && retry.headers.has('cookie')).toBe(false);
  });

  it('이전 파일을 계속 찾지 못하면 3회에서 멈추고 실제 404를 반환한다', async () => {
    const send = vi
      .fn<typeof fetch>()
      .mockImplementation(async () => new Response('missing', { status: 404 }));
    vi.stubGlobal('fetch', send);
    const response = await worker.fetch(new Request(origin + style));
    expect(send).toHaveBeenCalledTimes(3);
    expect(response.status).toBe(404);
    expect(await response.text()).toBe('missing');
  });

  it('다른 경로와 호스트, 인증·변경 요청, 범위 지정 요청에서는 다시 시도하지 않는다', async () => {
    const send = vi.fn<typeof fetch>().mockImplementation(async () => new Response(null, { status: 404 }));
    vi.stubGlobal('fetch', send);
    const requests = [
      new Request(origin + '/admin/login'),
      new Request(origin + '/api/v1/health'),
      new Request(origin + script + '.map'),
      new Request('https://example.org' + script),
      new Request(origin + script, { method: 'POST' }),
      new Request(origin + script, { headers: { authorization: 'example' } }),
      new Request(origin + script, { headers: { range: 'bytes=0-3' } }),
    ];
    for (const request of requests) await worker.fetch(request);
    expect(send.mock.calls).toEqual(requests.map((request) => [request]));
  });

  it('정상 응답, 원본의 대기 지시, 세션 변경, 권한 오류는 그대로 전달한다', async () => {
    const send = vi.fn<typeof fetch>();
    vi.stubGlobal('fetch', send);
    for (const response of [
      new Response('ok'),
      new Response(null, { status: 403 }),
      new Response(null, { status: 404, headers: { 'retry-after': '60' } }),
      new Response(null, { status: 404, headers: { 'set-cookie': 'example=1' } }),
    ]) {
      send.mockClear().mockResolvedValue(response);
      expect(await worker.fetch(new Request(origin + font))).toBe(response);
      expect(send).toHaveBeenCalledTimes(1);
    }
  });
});
