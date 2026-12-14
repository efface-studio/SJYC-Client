'use client';
import { useEffect, useState, type ReactNode } from 'react';
import { ages, type PartyRow } from '@/domain/rental';
import { errorMessage } from '@/api/errors';

export function useList<T>(get: () => Promise<T>, delay?: number) {
  const [value, setValue] = useState<T | null>(null),
    [error, setError] = useState(''),
    [revision, setRevision] = useState(0);
  useEffect(() => {
    let active = true;
    const read = async () => {
      try {
        const data = await get();
        if (active) {
          setValue(data);
          setError('');
        }
      } catch (e) {
        if (active) setError(errorMessage(e));
      }
    };
    void read();
    const timer = delay ? window.setInterval(() => void read(), delay) : undefined;
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [get, revision, delay]);
  return { value, error, reload: () => setRevision((n) => n + 1) };
}
export function Feedback({
  error,
  loading,
  retry,
  children,
}: {
  error: string;
  loading: boolean;
  retry: () => void;
  children?: ReactNode;
}) {
  if (error)
    return (
      <div role="alert" className="ks-note">
        {error}{' '}
        <button type="button" onClick={retry}>
          다시 시도
        </button>
      </div>
    );
  return loading ? <p role="status">불러오는 중…</p> : children;
}
export function Party({ value, change }: { value: PartyRow[]; change: (v: PartyRow[]) => void }) {
  function update(age: PartyRow['age'], sex: 'male' | 'female', n: number) {
    const row = value.find((r) => r.age === age) ?? { age, male: 0, female: 0 };
    change(
      [...value.filter((r) => r.age !== age), { ...row, [sex]: Math.max(0, Math.min(99, n)) }].filter(
        (r) => r.male + r.female > 0,
      ),
    );
  }
  return (
    <fieldset className="ks-party">
      <legend>연령대별 인원</legend>
      <div className="ks-counts">
        <b>연령대</b>
        <b>남</b>
        <b>여</b>
      </div>
      {ages.map((age) => (
        <div className="ks-counts" key={age}>
          <span>{age}</span>
          {(['male', 'female'] as const).map((sex) => (
            <input
              key={sex}
              aria-label={age + ' ' + (sex === 'male' ? '남' : '여')}
              type="number"
              inputMode="numeric"
              min="0"
              max="99"
              value={value.find((r) => r.age === age)?.[sex] || ''}
              placeholder="0"
              onChange={(e) => update(age, sex, Number(e.target.value) || 0)}
            />
          ))}
        </div>
      ))}
    </fieldset>
  );
}
export const total = (rows: PartyRow[]) => rows.reduce((n, r) => n + r.male + r.female, 0);
