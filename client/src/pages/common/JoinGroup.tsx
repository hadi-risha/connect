import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Users } from 'lucide-react';
import { get, post, errorInfo } from '@/lib/http';
import { useApi } from '@/hooks/useApi';
import { Button, LinkButton } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Spinner } from '@/components/ui/Spinner';
import { Avatar } from '@/components/chat/Avatar';
import type { Conversation } from '@/types/chat';

export default function JoinGroup() {
  const { token = '' } = useParams();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const invite = useApi(() => get<{ invite: { name: string; bio?: string; memberCount: number } }>(`/chat/invites/${token}`).then((r) => r.invite), token);

  if (invite.loading && !invite.data) return <Spinner label="Checking the invite" />;
  if (!invite.data) {
    return <div className="px-4 py-20"><EmptyState icon={Users} title="This invite does not work" text={invite.error || 'The link may have been reset or turned off by the group admin.'} action={<LinkButton to="/chat">Go to chat</LinkButton>} /></div>;
  }
  const i = invite.data;
  const join = async () => {
    setBusy(true);
    try {
      const res = await post<{ conversation: Conversation }>(`/chat/invites/${token}/join`);
      navigate(`/chat/${res.data.conversation._id}`, { replace: true });
    } catch (e) { setError(errorInfo(e).message); setBusy(false); }
  };
  return (
    <div className="mx-auto max-w-md px-4 py-16 text-center">
      <div className="rounded-3xl border border-line bg-surface p-8 shadow-card">
        <div className="flex justify-center"><Avatar name={i.name} group /></div>
        <h1 className="mt-4 font-serif text-3xl text-ink">{i.name}</h1>
        {i.bio ? <p className="mt-2 text-muted">{i.bio}</p> : null}
        <p className="mt-2 text-sm text-muted">{i.memberCount} members</p>
        {error ? <p role="alert" className="mt-4 text-sm text-coral">{error}</p> : null}
        <Button size="lg" className="mt-6 w-full" loading={busy} onClick={join}>Join group</Button>
      </div>
    </div>
  );
}
