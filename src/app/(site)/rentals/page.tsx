'use client';
import Link from 'next/link';
import { RentalDesk } from '@/features/kiosk/rental-desk';
import { rentalApi } from '@/api/rentals';
import { useSession } from '@/features/auth/session';
import '@/features/kiosk/kiosk.css';
export default function Page() {
  const user = useSession().data?.user;
  return (
    <div className="ks container-page py-10">
      <div className="mx-auto max-w-3xl">
        <h1 className="ks-user-title">물품 대여</h1>
        <RentalDesk
          key={user?.id ?? 'guest'}
          api={rentalApi}
          identity={
            user ? null : (
              <p className="ks-note">
                나의 대여 내역과 신청은 로그인 후 이용할 수 있어요.{' '}
                <Link href="/login?next=/rentals" className="underline">
                  로그인
                </Link>
              </p>
            )
          }
        />
      </div>
    </div>
  );
}
