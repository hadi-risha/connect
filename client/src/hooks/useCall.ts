import { useCallback, useEffect, useRef, useState } from 'react';
import { getSocket, request } from '@/lib/socket';

export interface CallUser { _id: string; name: string; avatarUrl?: string }
export interface Peer {
  socketId: string;
  user: CallUser;
  role: 'instructor' | 'student';
  mic: boolean;
  cam: boolean;
  screen: boolean;
}
interface JoinReply {
  you: Peer;
  role: 'instructor' | 'student';
  title: string;
  startsAt: string;
  endsAt: string;
  peers: Peer[];
  iceServers: RTCIceServer[];
}
interface SignalData { type: 'offer' | 'answer' | 'candidate'; sdp?: string; candidate?: RTCIceCandidateInit | null }

export type CallPhase = 'idle' | 'joining' | 'in' | 'ended';

/**
 * Everything about being in a call. The server only relays offers, answers and ICE candidates;
 * the media goes straight between browsers. A person who joins offers to everyone already in the room.
 */
export function useCall(roomKey: string) {
  const [phase, setPhase] = useState<CallPhase>('idle');
  const [error, setError] = useState('');
  const [endReason, setEndReason] = useState('');
  const [info, setInfo] = useState<Pick<JoinReply, 'title' | 'startsAt' | 'endsAt' | 'role'> | null>(null);
  const [peers, setPeers] = useState<Peer[]>([]);
  const [remote, setRemote] = useState<Record<string, MediaStream>>({});
  const [local, setLocal] = useState<MediaStream | null>(null);
  const [media, setMedia] = useState({ mic: true, cam: true, screen: false });

  const localRef = useRef<MediaStream | null>(null);
  const cameraTrack = useRef<MediaStreamTrack | null>(null);
  const screenStream = useRef<MediaStream | null>(null);
  const pcs = useRef(new Map<string, RTCPeerConnection>());
  const pending = useRef(new Map<string, RTCIceCandidateInit[]>());
  const ice = useRef<RTCIceServer[]>([]);
  const mediaRef = useRef(media);
  mediaRef.current = media;

  const signal = (to: string, data: SignalData) => void request('call:signal', { to, data }).catch(() => undefined);

  const dropPeer = useCallback((id: string) => {
    pcs.current.get(id)?.close();
    pcs.current.delete(id);
    pending.current.delete(id);
    setRemote((r) => { const { [id]: _gone, ...rest } = r; return rest; });
    setPeers((p) => p.filter((x) => x.socketId !== id));
  }, []);

  const connect = useCallback((id: string) => {
    const existing = pcs.current.get(id);
    if (existing) return existing;
    const pc = new RTCPeerConnection({ iceServers: ice.current });
    localRef.current?.getTracks().forEach((t) => pc.addTrack(t, localRef.current!));
    pc.onicecandidate = (e) => e.candidate && signal(id, { type: 'candidate', candidate: e.candidate.toJSON() });
    pc.ontrack = (e) => setRemote((r) => ({ ...r, [id]: e.streams[0] }));
    pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') pc.restartIce(); };
    pcs.current.set(id, pc);
    return pc;
  }, []);

  const offerTo = useCallback(async (id: string) => {
    const pc = connect(id);
    await pc.setLocalDescription(await pc.createOffer());
    signal(id, { type: 'offer', sdp: pc.localDescription?.sdp });
  }, [connect]);

  const cleanup = useCallback(() => {
    pcs.current.forEach((pc) => pc.close());
    pcs.current.clear();
    pending.current.clear();
    screenStream.current?.getTracks().forEach((t) => t.stop());
    screenStream.current = null;
    localRef.current?.getTracks().forEach((t) => t.stop());
    localRef.current = null;
    setLocal(null); setRemote({}); setPeers([]);
  }, []);

  /** Ask for camera and microphone. Falls back to audio only if there is no camera. */
  const prepare = useCallback(async () => {
    setError('');
    try {
      let stream: MediaStream;
      try { stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true }); }
      catch { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
      localRef.current = stream;
      cameraTrack.current = stream.getVideoTracks()[0] ?? null;
      setLocal(stream);
      setMedia({ mic: true, cam: Boolean(cameraTrack.current), screen: false });
    } catch {
      setError('We could not use your microphone or camera. Allow access in your browser, then try again.');
    }
  }, []);

  const join = useCallback(async () => {
    if (!localRef.current) return;
    setPhase('joining'); setError('');
    try {
      const res = await request<JoinReply>('call:join', { roomKey });
      ice.current = res.iceServers;
      setInfo({ title: res.title, startsAt: res.startsAt, endsAt: res.endsAt, role: res.role });
      setPeers(res.peers);
      setPhase('in');
      await request('call:media', { mic: mediaRef.current.mic, cam: mediaRef.current.cam, screen: false }).catch(() => undefined);
      await Promise.all(res.peers.map((p) => offerTo(p.socketId)));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not join the call');
      setPhase('idle');
    }
  }, [roomKey, offerTo]);

  // ---- events from the server ----
  useEffect(() => {
    const s = getSocket();
    const onJoined = (p: Peer) => setPeers((cur) => [...cur.filter((x) => x.socketId !== p.socketId), p]);
    const onLeft = ({ socketId }: { socketId: string }) => dropPeer(socketId);
    const onUpdated = (p: Peer) => setPeers((cur) => cur.map((x) => (x.socketId === p.socketId ? p : x)));
    const onSignal = async ({ from, data }: { from: string; data: SignalData }) => {
      const pc = connect(from);
      if (data.type === 'offer' && data.sdp) {
        await pc.setRemoteDescription({ type: 'offer', sdp: data.sdp });
        await flush(from, pc);
        await pc.setLocalDescription(await pc.createAnswer());
        signal(from, { type: 'answer', sdp: pc.localDescription?.sdp });
      } else if (data.type === 'answer' && data.sdp) {
        await pc.setRemoteDescription({ type: 'answer', sdp: data.sdp });
        await flush(from, pc);
      } else if (data.type === 'candidate' && data.candidate) {
        if (pc.remoteDescription) await pc.addIceCandidate(data.candidate).catch(() => undefined);
        else pending.current.set(from, [...(pending.current.get(from) ?? []), data.candidate]);
      }
    };
    const flush = async (id: string, pc: RTCPeerConnection) => {
      for (const c of pending.current.get(id) ?? []) await pc.addIceCandidate(c).catch(() => undefined);
      pending.current.delete(id);
    };
    const end = (reason: string) => { cleanup(); setEndReason(reason); setPhase('ended'); };
    const onReplaced = ({ reason }: { reason: string }) => end(reason);
    const onRemoved = ({ reason }: { reason: string }) => end(reason);
    s.on('call:peer-joined', onJoined);
    s.on('call:peer-left', onLeft);
    s.on('call:peer-updated', onUpdated);
    s.on('call:signal', onSignal);
    s.on('call:replaced', onReplaced);
    s.on('call:removed', onRemoved);
    return () => {
      s.off('call:peer-joined', onJoined); s.off('call:peer-left', onLeft); s.off('call:peer-updated', onUpdated);
      s.off('call:signal', onSignal); s.off('call:replaced', onReplaced); s.off('call:removed', onRemoved);
    };
  }, [connect, dropPeer, cleanup]);

  const tellMedia = (next: typeof media) => {
    setMedia(next);
    if (phase === 'in') void request('call:media', next).catch(() => undefined);
  };

  const toggleMic = () => {
    const next = { ...media, mic: !media.mic };
    localRef.current?.getAudioTracks().forEach((t) => (t.enabled = next.mic));
    tellMedia(next);
  };

  const toggleCam = () => {
    if (!cameraTrack.current) return;
    const next = { ...media, cam: !media.cam };
    cameraTrack.current.enabled = next.cam;
    tellMedia(next);
  };

  const swapVideo = (track: MediaStreamTrack | null) =>
    pcs.current.forEach((pc) => pc.getSenders().find((s) => s.track?.kind === 'video')?.replaceTrack(track).catch(() => undefined));

  const stopShare = useCallback(() => {
    screenStream.current?.getTracks().forEach((t) => t.stop());
    screenStream.current = null;
    swapVideo(cameraTrack.current);
    tellMedia({ ...mediaRef.current, screen: false });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleShare = async () => {
    if (media.screen) return stopShare();
    try {
      const display = await navigator.mediaDevices.getDisplayMedia({ video: true });
      screenStream.current = display;
      const track = display.getVideoTracks()[0];
      track.onended = stopShare;
      swapVideo(track);
      tellMedia({ ...media, screen: true });
    } catch { /* the person closed the picker */ }
  };

  const removePeer = (socketId: string) => void request('call:remove', { socketId }).catch((e) => setError(e.message));

  const leave = useCallback(async () => {
    await request('call:leave', {}).catch(() => undefined);
    cleanup();
    setPhase('ended');
    setEndReason('You left the call');
  }, [cleanup]);

  // leaving the page ends the call too
  useEffect(() => () => { void request('call:leave', {}).catch(() => undefined); cleanup(); }, [cleanup]);

  return { phase, error, endReason, info, peers, remote, local, media, prepare, join, leave, toggleMic, toggleCam, toggleShare, removePeer };
}
