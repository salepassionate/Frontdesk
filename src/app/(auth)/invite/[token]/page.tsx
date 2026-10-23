import Link from 'next/link';
import { UserPlus } from 'lucide-react';
import { CenteredAuth } from '@/components/auth/CenteredAuth';
import { AcceptInviteForm } from '@/components/auth/AcceptInviteForm';
import { inviteByToken } from '@/lib/team';
import { ROLE_LABELS } from '@/constants';

export const dynamic = 'force-dynamic';

// Staff invitation (db/staff.sql): /invite/<token> from the owner's email or Telegram.
export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const invite = await inviteByToken(token);
  const problem = !invite ? 'This invitation link is not valid. Check that you copied the whole link.'
    : invite.status === 'accepted' ? 'This invitation has already been used.'
      : invite.status === 'expired' ? 'This invitation has expired. Ask the shop owner to send a new one.'
        : invite.status === 'unavailable' ? 'This business is not available right now.' : '';

  return (
    <CenteredAuth icon={UserPlus} title={invite ? `Join ${invite.business}` : 'Invitation'}
      subtitle={invite ? `You're invited as ${ROLE_LABELS[invite.role].toLowerCase()}` : 'Staff invitation'}>
      {problem || !invite ? (
        <div className="space-y-4 text-center">
          <p role="alert" className="text-sm text-gray-300">{problem}</p>
          <Link href="/login" className="text-sm font-medium text-crimson-bright hover:underline">Go to sign in</Link>
        </div>
      ) : (
        <AcceptInviteForm token={token} email={invite.email} fullName={invite.full_name} />
      )}
    </CenteredAuth>
  );
}
