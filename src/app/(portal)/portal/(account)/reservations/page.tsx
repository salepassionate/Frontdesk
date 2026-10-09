import { redirect } from 'next/navigation';

// The original app has an empty /portal/reservations folder; deposit
// reservations are listed under My Bookings.
export default function ReservationsPage() {
  redirect('/portal/bookings');
}
