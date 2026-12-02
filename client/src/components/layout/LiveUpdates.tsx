import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Bell } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/hooks/redux';
import { loadCounts, reset, setNotifications } from '@/store/liveSlice';
import { closeSocket, getSocket } from '@/lib/socket';
import { Role } from '@/types/api';
import type { Conversation } from '@/types/chat';

/** Keeps the socket connected while signed in and turns server pushes into badges and toasts. Renders nothing. */
export function LiveUpdates() {
  const user = useAppSelector((s) => s.auth.user);
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const uid = user?.id;
  const role = user?.role;

  useEffect(() => {
    if (!uid) { closeSocket(); dispatch(reset()); return; }
    const chatToo = role !== Role.ADMIN;
    dispatch(loadCounts(chatToo));
    const s = getSocket();
    if (!s.connected) s.connect();

    const onNotification = (n: { title: string; message: string; unreadCount: number }) => {
      dispatch(setNotifications(n.unreadCount));
      toast(n.title, {
        icon: <Bell className="size-4 text-accent" />,
        duration: 5000,
      });
    };
    // Any chat change can move the unread total, so ask for the fresh figure.
    const refreshChat = () => { if (chatToo) dispatch(loadCounts(true)); };
    const onConversation = (_c: Conversation) => refreshChat();
    s.on('notification:new', onNotification);
    s.on('conversation:updated', onConversation);
    s.on('conversation:read', refreshChat);
    s.on('conversation:removed', refreshChat);
    s.on('connect', refreshChat);
    return () => {
      s.off('notification:new', onNotification);
      s.off('conversation:updated', onConversation);
      s.off('conversation:read', refreshChat);
      s.off('conversation:removed', refreshChat);
      s.off('connect', refreshChat);
    };
  }, [uid, role, dispatch, navigate]);

  return null;
}
