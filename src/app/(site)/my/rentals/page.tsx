'use client';
import { RentalDesk } from '@/features/kiosk/rental-desk';
import { rentalApi } from '@/api/rentals';
import '@/features/kiosk/kiosk.css';
export default function Page() {
  return (
    <section className="ks">
      <h2 className="ks-user-title">물품 대여</h2>
      <RentalDesk api={rentalApi} />
    </section>
  );
}
