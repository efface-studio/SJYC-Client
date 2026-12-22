'use client';
import { FacilityNav } from '@/components/site/facility-nav';
import { DirectoryIntro } from '@/components/site/directory-intro';
import Link from 'next/link';
import { RentalDesk } from '@/features/kiosk/rental-desk';
import { rentalApi } from '@/api/rentals';
import { useSession } from '@/features/auth/session';
import '@/features/kiosk/kiosk.css';
export default function Page() {
  const user = useSession().data?.user;
  return (
    <div className="directory-page directory-spaces">
      <DirectoryIntro kind="spaces" />
      <div id="directory-content" className="directory-content">
        <FacilityNav active="rentals" />
        <div className="ks mx-auto max-w-3xl">
          <h2 className="ks-user-title">물품 대여</h2>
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
    </div>
  );
}
