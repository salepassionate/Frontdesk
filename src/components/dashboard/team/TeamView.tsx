'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Copy, Link2, Mail, Send, UserCog, UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Field, Input, Select } from '@/components/ui/Field';
import { PageSkeleton } from '@/components/ui/Feedback';
import { Modal } from '@/components/ui/Modal';
import { StatusPill } from '@/components/ui/StatusPill';
import { Table, Td, Th, Tr } from '@/components/ui/Table';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import { timeAgo } from '@/lib/dates';
import { errorMessage } from '@/lib/errors';
import { ROLE_LABELS, STAFF_ROLES, type Role } from '@/constants';

// Team (db/staff.sql): the owner invites managers and salespeople, changes their
// role, switches them off, and links their Telegram for alerts and replies.

type Member = {
  id: string | null; user_id: string; full_name: string; email: string; role: Role;
  telegram_linked: boolean; telegram_link_code: string; is_active: boolean; created_at: string;
};
type Invite = { id: string; email: string; full_name: string; role: Role; expires_at: string; created_at: string };
type Team = { members: Member[]; invites: Invite[]; bot: string; max: number };
type InviteResult = { added: boolean; emailed: boolean; invite_url: string | null };

const ROLE_HINTS: Record<Exclude<Role, 'owner'>, string> = {
  manager: 'Everything except billing, the Telegram bot and the team.',
  sales: 'Inbox, customers, pipeline and leads; sees catalog and orders. No settings, no payment screenshots.',
};

export function TeamView() {
  const toast = useToast();
  const [team, setTeam] = useState<Team | null>(null);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState({ full_name: '', email: '', role: 'sales' });
  const [busy, setBusy] = useState('');
  const [shared, setShared] = useState<InviteResult & { email: string } | null>(null);
  const [code, setCode] = useState<{ name: string; code: string; bot: string } | null>(null);
  const [removing, setRemoving] = useState<Member | null>(null);

  const load = useCallback(async () => {
    try { setTeam(await api<Team>('/api/team')); }
    catch (issue) { setError(errorMessage(issue)); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function run(key: string, work: () => Promise<void>) {
    setBusy(key);
    try { await work(); await load(); }
    catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(''); }
  }

  function invite(event: FormEvent) {
    event.preventDefault();
    void run('invite', async () => {
      const result = await api<InviteResult>('/api/team/invites', { method: 'POST', body: draft });
      if (result.added) toast.success(`${draft.email} added to your team`, 'They can sign in with their existing account.');
      else setShared({ ...result, email: draft.email });
      setDraft({ full_name: '', email: '', role: draft.role });
    });
  }

  const copy = (text: string, what: string) => void navigator.clipboard.writeText(text).then(() => toast.success(`${what} copied`));

  if (error) return <Card className="p-6 text-sm text-crimson-bright">{error}</Card>;
  if (!team) return <PageSkeleton />;
  const staff = team.members.filter(member => member.role !== 'owner' && member.is_active).length;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-white">Team</h2>
        <p className="mt-1 text-sm text-muted">People who work in your shop. {staff} of {team.max} staff members.</p>
      </div>

      <Card className="pb-5">
        <CardHeader icon={UserPlus} title="Invite someone" subtitle="They get an email with a link to set their password. Existing accounts are added at once." />
        <form onSubmit={invite} className="grid gap-4 px-5 pt-5 md:grid-cols-[1fr_1fr_200px_auto] md:items-end">
          <Field label="Full name"><Input value={draft.full_name} onChange={event => setDraft({ ...draft, full_name: event.target.value })} maxLength={120} placeholder="Hana Tesfaye" /></Field>
          <Field label="Email"><Input type="email" value={draft.email} onChange={event => setDraft({ ...draft, email: event.target.value })} required placeholder="hana@example.com" /></Field>
          <Field label="Role">
            <Select value={draft.role} onChange={event => setDraft({ ...draft, role: event.target.value })}>
              {STAFF_ROLES.map(role => <option key={role} value={role}>{ROLE_LABELS[role]}</option>)}
            </Select>
          </Field>
          <Button type="submit" loading={busy === 'invite'}>{busy !== 'invite' && <Send className="h-4 w-4" />} Invite</Button>
          <p className="text-xs text-muted md:col-span-4">{ROLE_HINTS[draft.role as Exclude<Role, 'owner'>]}</p>
        </form>
      </Card>

      <Card>
        <CardHeader icon={UserCog} tint="blue" title="Members" subtitle={team.bot ? `Telegram: each member links their own account to @${team.bot} for alerts and replies.` : 'Connect your Telegram bot in Settings to link members’ Telegram.'} />
        <div className="mt-4">
          <Table>
            <thead><tr><Th>Name</Th><Th>Role</Th><Th>Telegram</Th><Th>Status</Th><Th className="text-right">Actions</Th></tr></thead>
            <tbody>
              {team.members.map(member => (
                <Tr key={member.user_id}>
                  <Td>
                    <div className="font-medium text-white">{member.full_name || member.email}</div>
                    <div className="text-xs text-muted">{member.email}</div>
                  </Td>
                  <Td>
                    {member.role === 'owner' || !member.id ? <StatusPill tone="purple">Owner</StatusPill> : (
                      <Select aria-label={`Role of ${member.full_name || member.email}`} value={member.role} disabled={Boolean(busy)} className="h-8 w-36 py-0 text-xs"
                        onChange={event => void run(`role:${member.id}`, async () => {
                          await api(`/api/team/members/${member.id}`, { method: 'PATCH', body: { role: event.target.value } });
                          toast.success('Role changed');
                        })}>
                        {STAFF_ROLES.map(role => <option key={role} value={role}>{ROLE_LABELS[role]}</option>)}
                      </Select>
                    )}
                  </Td>
                  <Td>{member.telegram_linked ? <StatusPill tone="green" dot>Linked</StatusPill> : <span className="text-xs text-muted">Not linked</span>}</Td>
                  <Td><StatusPill status={member.is_active ? 'active' : 'inactive'} /></Td>
                  <Td className="text-right">
                    {member.id && (
                      <div className="flex flex-wrap justify-end gap-1.5">
                        {team.bot && member.is_active && (
                          <Button size="sm" variant="secondary" loading={busy === `code:${member.id}`} disabled={Boolean(busy)}
                            onClick={() => void run(`code:${member.id}`, async () => {
                              const result = await api<{ code: string; bot: string }>(`/api/team/members/${member.id}/telegram-code`, { method: 'POST' });
                              setCode({ name: member.full_name || member.email, ...result });
                            })}>
                            <Link2 className="h-3.5 w-3.5" /> Telegram code
                          </Button>
                        )}
                        <Button size="sm" variant="ghost" disabled={Boolean(busy)}
                          onClick={() => void run(`active:${member.id}`, async () => {
                            await api(`/api/team/members/${member.id}`, { method: 'PATCH', body: { is_active: !member.is_active } });
                            toast.success(member.is_active ? 'Access switched off' : 'Access switched on');
                          })}>
                          {member.is_active ? 'Deactivate' : 'Activate'}
                        </Button>
                        <Button size="sm" variant="danger" disabled={Boolean(busy)} onClick={() => setRemoving(member)}>Remove</Button>
                      </div>
                    )}
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        </div>
      </Card>

      {team.invites.length > 0 && (
        <Card className="pb-2">
          <CardHeader icon={Mail} tint="amber" title="Pending invitations" subtitle="Links stay valid for 7 days. Invite again to send a fresh link." />
          <div className="mt-4">
            <Table>
              <thead><tr><Th>Email</Th><Th>Role</Th><Th>Sent</Th><Th className="text-right">Actions</Th></tr></thead>
              <tbody>
                {team.invites.map(pending => (
                  <Tr key={pending.id}>
                    <Td><div className="text-white">{pending.email}</div>{pending.full_name && <div className="text-xs text-muted">{pending.full_name}</div>}</Td>
                    <Td>{ROLE_LABELS[pending.role]}</Td>
                    <Td className="text-xs">{timeAgo(pending.created_at)}</Td>
                    <Td className="text-right">
                      <Button size="sm" variant="ghost" loading={busy === `revoke:${pending.id}`} disabled={Boolean(busy)}
                        onClick={() => void run(`revoke:${pending.id}`, async () => {
                          await api(`/api/team/invites/${pending.id}`, { method: 'DELETE' });
                          toast.success('Invitation revoked');
                        })}>Revoke</Button>
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          </div>
        </Card>
      )}

      <Modal open={Boolean(shared)} onClose={() => setShared(null)} title="Invitation created"
        subtitle={shared?.emailed ? `We emailed ${shared.email}.` : `The email to ${shared?.email} could not be sent — share the link yourself.`}
        footer={<Button onClick={() => setShared(null)}>Done</Button>}>
        {shared?.invite_url && (
          <div className="space-y-3 text-sm">
            <p className="text-gray-300">You can also send this link on Telegram. It is shown only once.</p>
            <div className="flex items-center gap-2 rounded-xl border border-ink-700 bg-ink-850 p-3">
              <code className="min-w-0 flex-1 break-all font-mono text-xs text-white">{shared.invite_url}</code>
              <button type="button" onClick={() => copy(shared.invite_url!, 'Link')} aria-label="Copy link"
                className="rounded p-1.5 text-gray-400 hover:bg-ink-700 hover:text-white"><Copy className="h-4 w-4" /></button>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={Boolean(code)} onClose={() => setCode(null)} title="Telegram link code" subtitle={code ? `For ${code.name}` : undefined}
        footer={<Button onClick={() => setCode(null)}>Done</Button>}>
        {code && (
          <div className="space-y-3 text-sm text-gray-300">
            <p>Ask them to send this to <a className="text-crimson-bright hover:underline" href={`https://t.me/${code.bot}`} target="_blank" rel="noreferrer">@{code.bot}</a> from their own Telegram:</p>
            <div className="flex items-center gap-2">
              <code className="rounded-lg bg-ink-850 px-3 py-1.5 font-mono text-white">/staff {code.code}</code>
              <button type="button" onClick={() => copy(`/staff ${code.code}`, 'Command')} aria-label="Copy command"
                className="rounded p-1.5 text-gray-400 hover:bg-ink-700 hover:text-white"><Copy className="h-4 w-4" /></button>
            </div>
            <p className="text-xs text-muted">A new code replaces the old one.</p>
          </div>
        )}
      </Modal>

      <Modal open={Boolean(removing)} onClose={() => setRemoving(null)} size="sm" title="Remove from team?"
        subtitle={removing ? `${removing.full_name || removing.email} loses access to your dashboard. Chats they were handling go back to the AI.` : undefined}
        footer={<>
          <Button variant="ghost" onClick={() => setRemoving(null)}>Cancel</Button>
          <Button variant="danger" loading={busy === 'remove'} onClick={() => removing && void run('remove', async () => {
            await api(`/api/team/members/${removing.id}`, { method: 'DELETE' });
            toast.success('Removed from your team');
            setRemoving(null);
          })}>Remove</Button>
        </>}>
        <p className="text-sm text-muted">Their account stays; you can invite them again later.</p>
      </Modal>
    </div>
  );
}
