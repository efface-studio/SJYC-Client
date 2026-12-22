import Link from 'next/link';
import { cn } from '@/lib/cn';

export function FacilityNav({ active }: { active: 'spaces' | 'rentals' }) {
  return (
    <nav className="mb-5 flex gap-6 border-b border-line" aria-label="시설 이용">
      {(
        [
          ['spaces', '공간 예약'],
          ['rentals', '물품 대여'],
        ] as const
      ).map(([key, label]) => (
        <Link
          key={key}
          href={'/' + key + '#directory-content'}
          aria-current={key === active ? 'page' : undefined}
          className={cn(
            'flex min-h-12 items-center border-b-2 text-base font-bold hover:text-brand-700',
            key === active ? 'border-ink-900' : 'border-transparent text-ink-600',
          )}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
