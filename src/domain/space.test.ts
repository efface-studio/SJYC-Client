import { instantKst, reservationPhase } from './space';

it('확정과 입실을 구분하고 시작 10분 뒤, 종료 시각, 수동 퇴실을 즉시 반영한다', () => {
  const date = '2026-12-22';
  const approved = { date, status: 'approved' as const, startTime: '10:00', endTime: '12:00' };
  const cutoff = instantKst(date, '10:10');
  const end = instantKst(date, '12:00');
  expect(reservationPhase(approved, cutoff - 1)).toBe('reserved');
  expect(reservationPhase(approved, cutoff)).toBe('unclaimed');
  expect(reservationPhase({ ...approved, status: 'cancelled' }, cutoff)).toBe('cancelled');
  expect(
    reservationPhase({ ...approved, status: 'cancelled', noShowAt: new Date(cutoff).toISOString() }, end),
  ).toBe('unclaimed');
  const started = { ...approved, checkedInAt: new Date(cutoff - 1).toISOString() };
  expect(reservationPhase(started, cutoff)).toBe('inUse');
  expect(reservationPhase(started, end)).toBe('checkedOut');
  expect(reservationPhase({ ...started, checkedOutAt: new Date(end - 1000).toISOString() }, end - 1)).toBe(
    'checkedOut',
  );
});
