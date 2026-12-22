import { vi } from 'vitest';
import { ageOn, memberName, memberProfileSchema, needsGuardian } from './membership';
import { reservationSchema } from './schemas';

it('가입할 때는 서울 시각 생일을 기준으로 만 14세를 판정한다', () => {
  vi.useFakeTimers();
  try {
    const birth = '2012-12-22';
    const data = { birthDate: birth, sex: '여', residence: '중구' };
    vi.setSystemTime(new Date('2026-12-21T14:59:59Z'));
    expect(needsGuardian(birth)).toBe(true);
    expect(memberProfileSchema.safeParse(data).success).toBe(false);
    expect(
      memberProfileSchema.safeParse({
        ...data,
        guardianName: '김보호',
        guardianRelation: '모',
        guardianConsent: 'on',
      }).success,
    ).toBe(true);
    vi.setSystemTime(new Date('2026-12-21T15:00:00Z'));
    expect(ageOn(birth)).toBe(14);
    expect(needsGuardian(birth)).toBe(false);
    expect(memberProfileSchema.safeParse(data).success).toBe(true);
    expect(memberProfileSchema.safeParse({ ...data, birthDate: '2012-02-31' }).success).toBe(false);
    expect(memberName.safeParse('이1234567').success).toBe(false);
  } finally {
    vi.useRealTimers();
  }
});

it('동반자 회원번호의 앞자리 0을 보존하고 중복·인원 불일치·잘못된 길이를 거절한다', () => {
  const input = {
    date: '2026-12-22',
    startTime: '11:00',
    endTime: '13:00',
    purpose: '동아리 모임 연습',
    phone: '01012345678',
    headcount: 3,
    agreePrivacy: 'on',
    companionNos: '00001026, 00002026',
  };
  expect(reservationSchema.parse(input).companionNos).toEqual(['00001026', '00002026']);
  for (const companionNos of [
    '00001026,00001026',
    '00001026',
    '000010261 00002026',
    '00001026 00002026 00003026',
  ]) {
    expect(reservationSchema.safeParse({ ...input, companionNos }).success).toBe(false);
  }
});
