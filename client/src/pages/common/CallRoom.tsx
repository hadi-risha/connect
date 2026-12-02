import { useEffect, useRef } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Mic, MicOff, MonitorUp, PhoneOff, Video, VideoOff, UserX, Loader2, ArrowLeft } from 'lucide-react';
import { Logo } from '@/components/ui/Logo';
import { Button, LinkButton } from '@/components/ui/Button';
import { useAppSelector } from '@/hooks/redux';
import { useCall, type Peer } from '@/hooks/useCall';
import { initials, timeOf } from '@/lib/format';

function Tile({ stream, name, muted, mic, cam, self, onRemove }: {
  stream: MediaStream | null; name: string; muted?: boolean; mic: boolean; cam: boolean; self?: boolean; onRemove?: () => void;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => { if (ref.current) ref.current.srcObject = stream; }, [stream]);
  const showVideo = Boolean(stream) && cam;
  return (
    <div className="group relative aspect-video overflow-hidden rounded-2xl bg-[#0a2233]">
      <video ref={ref} autoPlay playsInline muted={muted} className={`size-full object-cover ${self ? '-scale-x-100' : ''} ${showVideo ? '' : 'hidden'}`} />
      {!showVideo ? (
        <div className="absolute inset-0 grid place-items-center">
          <span className="grid size-20 place-items-center rounded-full bg-white/10 text-2xl font-bold text-white">{initials(name)}</span>
        </div>
      ) : null}
      <div className="absolute bottom-3 left-3 flex items-center gap-2 rounded-full bg-black/55 px-3 py-1 text-xs text-white backdrop-blur">
        {!mic ? <MicOff className="size-3.5 text-coral" aria-label="Muted" /> : null}
        {name}{self ? ' (you)' : ''}
      </div>
      {onRemove ? (
        <button onClick={onRemove} aria-label={`Remove ${name}`} title="Remove from call"
          className="absolute right-3 top-3 grid size-8 place-items-center rounded-full bg-black/55 text-white opacity-0 backdrop-blur transition hover:bg-coral group-hover:opacity-100 focus:opacity-100">
          <UserX className="size-4" />
        </button>
      ) : null}
    </div>
  );
}

export default function CallRoom() {
  const { roomKey = '' } = useParams();
  const user = useAppSelector((s) => s.auth.user)!;
  const call = useCall(roomKey);
  const { phase, media } = call;

  useEffect(() => { void call.prepare(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const home = `/${user.role}/bookings`;

  if (phase === 'ended') {
    return (
      <Screen>
        <div className="mx-auto max-w-md text-center">
          <h1 className="font-serif text-3xl text-white">{call.endReason || 'The call has ended'}</h1>
          <p className="mt-3 text-white/60">Thanks for joining. Your attendance is recorded automatically.</p>
          <div className="mt-8"><LinkButton to={home}>Back to my bookings</LinkButton></div>
        </div>
      </Screen>
    );
  }

  if (phase !== 'in') {
    return (
      <Screen>
        <div className="mx-auto grid w-full max-w-4xl gap-8 md:grid-cols-[1.3fr_1fr] md:items-center">
          <div>
            <Tile stream={call.local} name={user.name} muted mic={media.mic} cam={media.cam} self />
            <div className="mt-4 flex justify-center gap-3">
              <Control on={media.mic} onClick={call.toggleMic} onIcon={Mic} offIcon={MicOff} label="Microphone" />
              <Control on={media.cam} onClick={call.toggleCam} onIcon={Video} offIcon={VideoOff} label="Camera" />
            </div>
          </div>
          <div className="text-white">
            <h1 className="font-serif text-3xl">Ready to join?</h1>
            <p className="mt-3 text-white/60">Check how you look and sound. You can change the microphone and camera any time in the call.</p>
            {call.error ? <p role="alert" className="mt-4 rounded-xl border border-coral/40 bg-coral/10 p-3 text-sm">{call.error}</p> : null}
            <div className="mt-6 flex flex-wrap gap-3">
              {call.local ? (
                <Button size="lg" loading={phase === 'joining'} onClick={call.join}>Join now</Button>
              ) : (
                <Button size="lg" onClick={call.prepare}>Allow camera and microphone</Button>
              )}
              <Link to={home} className="inline-flex h-14 items-center gap-2 px-4 text-sm text-white/70 hover:text-white"><ArrowLeft className="size-4" aria-hidden /> Not now</Link>
            </div>
          </div>
        </div>
      </Screen>
    );
  }

  const isInstructor = call.info?.role === 'instructor';
  const count = call.peers.length + 1;
  const cols = count <= 1 ? 'grid-cols-1 max-w-2xl' : count <= 4 ? 'sm:grid-cols-2' : 'sm:grid-cols-2 lg:grid-cols-3';
  return (
    <div className="flex h-screen flex-col bg-[#04121c] text-white">
      <header className="flex items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Logo size="sm" />
        <p className="truncate text-sm text-white/70">{call.info?.title} · ends {call.info ? timeOf(call.info.endsAt) : ''}</p>
        <span className="hidden rounded-full bg-white/10 px-3 py-1 text-xs sm:block">{count} in call</span>
      </header>
      <main className="flex-1 overflow-y-auto p-3 sm:p-6">
        <div className={`mx-auto grid w-full max-w-6xl gap-3 ${cols}`}>
          <Tile stream={call.local} name={user.name} muted mic={media.mic} cam={media.cam || media.screen} self={!media.screen} />
          {call.peers.map((p: Peer) => (
            <Tile key={p.socketId} stream={call.remote[p.socketId] ?? null} name={p.user.name} mic={p.mic} cam={p.cam || p.screen}
              onRemove={isInstructor ? () => call.removePeer(p.socketId) : undefined} />
          ))}
        </div>
        {call.peers.length === 0 ? (
          <p className="mt-8 flex items-center justify-center gap-2 text-sm text-white/60"><Loader2 className="size-4 animate-spin" aria-hidden /> Waiting for others to join</p>
        ) : null}
        {call.error ? <p role="alert" className="mt-4 text-center text-sm text-coral">{call.error}</p> : null}
      </main>
      <footer className="flex items-center justify-center gap-3 px-4 py-4">
        <Control on={media.mic} onClick={call.toggleMic} onIcon={Mic} offIcon={MicOff} label="Microphone" />
        <Control on={media.cam} onClick={call.toggleCam} onIcon={Video} offIcon={VideoOff} label="Camera" />
        <Control on={!media.screen} onClick={call.toggleShare} onIcon={MonitorUp} offIcon={MonitorUp} label={media.screen ? 'Stop sharing' : 'Share screen'} highlight={media.screen} />
        <button onClick={call.leave} className="inline-flex h-12 items-center gap-2 rounded-full bg-coral px-6 text-sm font-semibold text-white hover:brightness-110">
          <PhoneOff className="size-5" aria-hidden /> Leave
        </button>
      </footer>
    </div>
  );
}

function Screen({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-[#04121c]">
      <header className="px-6 py-4"><Logo /></header>
      <div className="flex flex-1 items-center px-4 pb-12 sm:px-6">{children}</div>
    </div>
  );
}

function Control({ on, onClick, onIcon: On, offIcon: Off, label, highlight }: {
  on: boolean; onClick: () => void; onIcon: typeof Mic; offIcon: typeof Mic; label: string; highlight?: boolean;
}) {
  const Icon = on ? On : Off;
  return (
    <button onClick={onClick} aria-label={label} aria-pressed={!on} title={label}
      className={`grid size-12 place-items-center rounded-full transition ${highlight ? 'bg-mint text-[#04281c]' : on ? 'bg-white/10 text-white hover:bg-white/20' : 'bg-coral text-white'}`}>
      <Icon className="size-5" />
    </button>
  );
}
