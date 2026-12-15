import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ApiError } from '@/api/errors';
import { useList } from './fields';

let hidden = false;
beforeEach(() => {
  hidden = false;
  vi.useFakeTimers();
  vi.spyOn(document, 'hidden', 'get').mockImplementation(() => hidden);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});
async function tick(ms: number) {
  await act(() => vi.advanceTimersByTimeAsync(ms));
}
async function visibility(next: boolean) {
  await act(async () => {
    hidden = next;
    document.dispatchEvent(new Event('visibilitychange'));
  });
}
it('선택한 탭에서만 조회하고 화면 복귀 시 바로 다시 읽는다', async () => {
  const get = vi.fn(async () => ['농구공']);
  const hook = renderHook((active) => useList(get, 15_000, active), { initialProps: false });
  await tick(60_000);
  expect(get).not.toHaveBeenCalled();
  hook.rerender(true);
  await tick(30_000);
  expect(get).toHaveBeenCalledTimes(3);
  await visibility(true);
  await tick(90_000);
  expect(get).toHaveBeenCalledTimes(3);
  await visibility(false);
  expect(get).toHaveBeenCalledTimes(4);
  hook.rerender(false);
  await tick(60_000);
  expect(get).toHaveBeenCalledTimes(4);
});
it('응답이 느려도 같은 목록을 중복 조회하지 않는다', async () => {
  let done: (v: string) => void = () => {};
  const get = vi.fn(
    () =>
      new Promise<string>((resolve) => {
        done = resolve;
      }),
  );
  const hook = renderHook(() => useList(get, 15_000));
  await tick(60_000);
  expect(get).toHaveBeenCalledTimes(1);
  await act(async () => {
    done('정상');
  });
  expect(hook.result.current.value).toBe('정상');
  await tick(15_000);
  expect(get).toHaveBeenCalledTimes(2);
  hook.unmount();
  await tick(15_000);
  expect(get).toHaveBeenCalledTimes(2);
});
it('권한 오류 후 자동 재시도하지 않고 직접 새로고침하면 복구한다', async () => {
  const get = vi
    .fn<() => Promise<string>>()
    .mockRejectedValueOnce(new ApiError('FORBIDDEN', '권한 없음'))
    .mockResolvedValue('허용됨');
  const { result } = renderHook(() => useList(get, 15_000));
  await tick(90_000);
  expect(get).toHaveBeenCalledTimes(1);
  expect(result.current.error).toBe('권한 없음');
  await act(async () => {
    result.current.reload();
  });
  expect(result.current.value).toBe('허용됨');
  expect(result.current.error).toBe('');
});
it('로그인이 만료되면 화면에 남은 이전 대여 내역을 즉시 지운다', async () => {
  const get = vi
    .fn<() => Promise<string>>()
    .mockResolvedValueOnce('이전 내역')
    .mockRejectedValueOnce(new ApiError('UNAUTHENTICATED', '세션 만료'));
  const { result } = renderHook(() => useList(get, 15_000));
  await tick(0);
  expect(result.current.value).toBe('이전 내역');
  await tick(15_000);
  expect(result.current.value).toBeNull();
  expect(result.current.error).toBe('세션 만료');
});

it('한도 초과 시 1분간 추가 호출을 멈춘다', async () => {
  const get = vi
    .fn<() => Promise<string>>()
    .mockRejectedValueOnce(new ApiError('RATE_LIMITED', '한도'))
    .mockResolvedValue('정상');
  renderHook(() => useList(get, 15_000));
  await tick(59_999);
  expect(get).toHaveBeenCalledTimes(1);
  await tick(1);
  expect(get).toHaveBeenCalledTimes(2);
});
