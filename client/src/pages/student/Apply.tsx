import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Clock, GraduationCap, XCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { get, post, errorInfo } from '@/lib/http';
import { useApi } from '@/hooks/useApi';
import { useAppDispatch, useAppSelector } from '@/hooks/redux';
import { loadMe } from '@/store/authSlice';
import { DetailsForm } from '@/components/instructor/DetailsForm';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import type { Application, InstructorDetails } from '@/types/instructor';

/** Students apply to teach here. An admin reviews the application. */
export default function Apply() {
  const user = useAppSelector((s) => s.auth.user)!;
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const app = useApi(() => get<{ application: Application | null }>('/instructors/applications/me').then((r) => r.application), user.id);

  if (app.loading && !app.data && app.data !== null) return <Spinner label="Loading" />;
  const a = app.data;

  const submit = async (d: InstructorDetails) => {
    try {
      await post('/instructors/applications', d);
      toast.success('Application sent. We will review it soon.');
      app.reload();
    } catch (e) {
      const info = errorInfo(e);
      if (!Object.keys(info.fields).length) toast.error(info.message);
      return info.fields;
    }
  };

  const switchNow = async () => {
    try {
      await post('/users/me/switch-role', { role: 'instructor' });
      await dispatch(loadMe());
      navigate('/instructor/home');
    } catch (e) { toast.error(errorInfo(e).message); }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6 sm:py-14">
      <span className="inline-flex items-center gap-2 text-sm font-semibold text-accent"><GraduationCap className="size-5" aria-hidden /> Teach on Connect</span>
      <h1 className="mt-3 font-serif text-4xl text-ink sm:text-5xl">Become an instructor</h1>

      {a?.status === 'pending' ? (
        <Status icon={Clock} tone="amber" title="Your application is being reviewed" text="Our team looks at every application. You will get a notification as soon as there is a decision." />
      ) : a?.status === 'approved' || user.instructorApproved ? (
        <Status icon={CheckCircle2} tone="mint" title="You are approved!" text="You can switch to your instructor account at any time from the menu, and back to student when you like."
          action={<Button onClick={switchNow}>Switch to instructor</Button>} />
      ) : (
        <>
          {a?.status === 'rejected' ? (
            <div role="alert" className="mt-6 flex gap-3 rounded-2xl border border-coral/40 bg-coral/10 p-4 text-sm">
              <XCircle className="mt-0.5 size-5 shrink-0 text-coral" aria-hidden />
              <p><b className="text-ink">Your last application was not approved.</b> {a.rejectionReason}<br /><span className="text-muted">You can improve it and apply again.</span></p>
            </div>
          ) : null}
          <p className="mt-4 text-muted">Tell us about yourself. This is also what students will see on your profile.</p>
          <div className="mt-8"><DetailsForm initial={a ?? undefined} submitLabel="Send application" onSubmit={submit} /></div>
        </>
      )}
    </div>
  );
}

function Status({ icon: Icon, tone, title, text, action }: { icon: typeof Clock; tone: 'amber' | 'mint'; title: string; text: string; action?: React.ReactNode }) {
  return (
    <div className="mt-8 rounded-3xl border border-line bg-surface p-8 shadow-card">
      <Icon className={`size-10 ${tone === 'mint' ? 'text-mint' : 'text-amber-500'}`} aria-hidden />
      <h2 className="mt-4 font-serif text-2xl text-ink">{title}</h2>
      <p className="mt-2 text-muted">{text}</p>
      {action ? <div className="mt-6">{action}</div> : null}
    </div>
  );
}
