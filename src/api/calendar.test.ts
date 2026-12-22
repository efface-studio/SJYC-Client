import { vi } from 'vitest';
import { calendarQuery } from './calendar';

const list = vi.hoisted(() => vi.fn());
vi.mock('@/api', () => ({ api: { programs: { list } } }));

it('일정이 50건을 넘는 달도 페이지를 이어 받아 마지막 프로그램을 표시한다', async () => {
  const items = Array.from({ length: 101 }, (_, id) => ({ id: String(id) }));
  list.mockImplementation(({ page, pageSize }: { page: number; pageSize: number }) =>
    Promise.resolve({
      items: items.slice((page - 1) * pageSize, page * pageSize),
      total: items.length,
    }),
  );
  const query = calendarQuery('2026-12');
  expect(await query.queryFn()).toEqual(items);
  expect(list).toHaveBeenCalledTimes(3);
  expect(list).toHaveBeenLastCalledWith({ month: '2026-12', page: 3, pageSize: 50 });
});

it('다음 페이지를 조회하는 도중 일정이 사라져도 무한 요청을 하지 않는다', async () => {
  list.mockReset().mockResolvedValue({ items: [], total: 1 });
  expect(await calendarQuery('2026-11').queryFn()).toEqual([]);
  expect(list).toHaveBeenCalledTimes(1);
});
