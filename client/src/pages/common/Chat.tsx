import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { MessageSquarePlus, MessagesSquare } from 'lucide-react';
import { get } from '@/lib/http';
import { getSocket, request } from '@/lib/socket';
import { useAppSelector } from '@/hooks/redux';
import { Avatar } from '@/components/chat/Avatar';
import { Thread } from '@/components/chat/Thread';
import { CreateGroupDialog, NewChatDialog } from '@/components/chat/NewChatDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import type { Conversation } from '@/types/chat';

const when = (iso: string) => {
  const d = new Date(iso);
  return d.toDateString() === new Date().toDateString()
    ? d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
    : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};

export default function Chat() {
  const { id } = useParams();
  const navigate = useNavigate();
  const user = useAppSelector((s) => s.auth.user)!;
  const [list, setList] = useState<Conversation[] | null>(null);
  const [online, setOnline] = useState<Record<string, boolean>>({});
  const [newChat, setNewChat] = useState(false);
  const [newGroup, setNewGroup] = useState(false);

  const load = useCallback(() => get<{ conversations: Conversation[] }>('/chat/conversations').then((r) => setList(r.conversations)).catch(() => setList([])), []);
  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    const s = getSocket();
    const onUpdated = (c: Conversation) => setList((cur) => {
      const rest = (cur ?? []).filter((x) => x._id !== c._id);
      return [c, ...rest].sort((a, b) => Date.parse(b.lastMessageAt) - Date.parse(a.lastMessageAt));
    });
    const onRemoved = ({ conversationId }: { conversationId: string }) => {
      setList((cur) => (cur ?? []).filter((x) => x._id !== conversationId));
      if (conversationId === id) navigate('/chat', { replace: true });
    };
    const onPresence = (p: { userId: string; online: boolean }) => setOnline((o) => ({ ...o, [p.userId]: p.online }));
    s.on('conversation:updated', onUpdated);
    s.on('conversation:removed', onRemoved);
    s.on('presence:update', onPresence);
    return () => { s.off('conversation:updated', onUpdated); s.off('conversation:removed', onRemoved); s.off('presence:update', onPresence); };
  }, [id, navigate]);

  const otherIds = useMemo(() => (list ?? []).map((c) => c.other?._id).filter(Boolean).join(','), [list]);
  useEffect(() => {
    if (!otherIds) return;
    request<{ status: Record<string, { online: boolean }> }>('presence:watch', { userIds: otherIds.split(',') })
      .then((r) => setOnline((o) => ({ ...o, ...Object.fromEntries(Object.entries(r.status).map(([k, v]) => [k, v.online])) })))
      .catch(() => undefined);
  }, [otherIds]);

  const open = (cid: string) => { setNewChat(false); setNewGroup(false); void load(); navigate(`/chat/${cid}`); };
  // A chat with no messages yet is not in the list, so open it from its own request.
  const [fetched, setFetched] = useState<Conversation | null>(null);
  const inList = list?.find((c) => c._id === id) ?? null;
  useEffect(() => {
    if (!id || inList || list === null) { setFetched(null); return; }
    get<{ conversation: Conversation }>(`/chat/conversations/${id}`).then((r) => setFetched(r.conversation)).catch(() => navigate('/chat', { replace: true }));
  }, [id, inList, list, navigate]);
  const active = inList ?? (fetched?._id === id ? fetched : null);

  return (
    <div className="mx-auto flex h-[calc(100dvh-4rem)] max-w-7xl overflow-hidden border-line md:my-4 md:h-[calc(100dvh-6rem)] md:rounded-3xl md:border">
      <aside className={`${id ? 'hidden md:flex' : 'flex'} w-full min-w-0 flex-col border-r border-line bg-surface md:w-80 lg:w-96`} aria-label="Conversations">
        <div className="flex items-center justify-between px-5 py-4">
          <h1 className="font-serif text-2xl text-ink">Chat</h1>
          <Button size="sm" onClick={() => setNewChat(true)}><MessageSquarePlus className="size-4" aria-hidden /> New</Button>
        </div>
        <ul className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
          {list === null ? <Spinner label="Loading chats" /> : null}
          {list?.map((c) => {
            const name = c.type === 'group' ? c.name ?? 'Group' : c.other?.name ?? 'Chat';
            const preview = c.lastMessage ? (c.lastMessage.deleted ? 'Message deleted' : `${c.lastMessage.senderId === user.id ? 'You: ' : c.type === 'group' && c.lastMessage.senderName ? `${c.lastMessage.senderName}: ` : ''}${c.lastMessage.text ?? 'Picture'}`) : 'No messages yet';
            return (
              <li key={c._id}>
                <button onClick={() => navigate(`/chat/${c._id}`)} aria-current={c._id === id ? 'true' : undefined}
                  className={`flex w-full items-center gap-3 rounded-2xl p-3 text-left transition ${c._id === id ? 'bg-surface-2' : 'hover:bg-surface-2'}`}>
                  <Avatar name={name} src={c.other?.avatarUrl} group={c.type === 'group'} online={Boolean(c.other && online[c.other._id])} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2"><span className="truncate font-semibold text-ink">{name}</span><span className="shrink-0 text-xs text-muted">{when(c.lastMessageAt)}</span></span>
                    <span className="flex items-center justify-between gap-2"><span className={`truncate text-sm ${c.unreadCount ? 'font-medium text-ink' : 'text-muted'}`}>{preview}</span>
                      {c.unreadCount ? <span className="grid min-w-5 shrink-0 place-items-center rounded-full bg-accent px-1.5 text-xs font-bold text-accent-ink" aria-label={`${c.unreadCount} unread`}>{c.unreadCount}</span> : null}</span>
                  </span>
                </button>
              </li>
            );
          })}
          {list && list.length === 0 ? (
            <div className="p-3"><EmptyState icon={MessagesSquare} title="No chats yet"
              text={user.role === 'student' ? 'Start a conversation with an instructor, or create a group.' : 'Students who book your sessions can chat with you here.'}
              action={<Button onClick={() => setNewChat(true)}>Start a chat</Button>} /></div>
          ) : null}
        </ul>
      </aside>

      <main className={`${id ? 'flex' : 'hidden md:flex'} min-w-0 flex-1 flex-col bg-bg`}>
        {active ? (
          <Thread key={active._id} conversation={active} meId={user.id} online={Boolean(active.other && online[active.other._id])}
            onBack={() => navigate('/chat')} onClosed={() => { void load(); navigate('/chat'); }} />
        ) : (
          <div className="grid flex-1 place-items-center p-6">
            <EmptyState icon={MessagesSquare} title="Pick a conversation" text="Choose a chat on the left, or start a new one." />
          </div>
        )}
      </main>

      <NewChatDialog open={newChat} onClose={() => setNewChat(false)} onOpen={open} role={user.role} onGroup={() => { setNewChat(false); setNewGroup(true); }} />
      <CreateGroupDialog open={newGroup} onClose={() => setNewGroup(false)} onCreated={open} />
    </div>
  );
}
