import toast from 'react-hot-toast';
import { get, http, errorInfo } from '@/lib/http';
import { useApi } from '@/hooks/useApi';
import { DetailsForm } from '@/components/instructor/DetailsForm';
import { Spinner } from '@/components/ui/Spinner';
import type { InstructorDetails } from '@/types/instructor';

export default function InstructorProfileEdit() {
  const p = useApi(() => get<{ profile: InstructorDetails }>('/instructors/me/profile').then((r) => r.profile), 'me');
  if (p.loading && !p.data) return <Spinner label="Loading your profile" />;
  const save = async (d: InstructorDetails) => {
    try { await http.put('/instructors/me/profile', d); toast.success('Profile saved'); }
    catch (e) { const i = errorInfo(e); if (!Object.keys(i.fields).length) toast.error(i.message); return i.fields; }
  };
  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <h1 className="font-serif text-4xl text-ink sm:text-5xl">Your teaching profile</h1>
      <p className="mt-2 text-muted">This is what students see on your public profile.</p>
      <div className="mt-8"><DetailsForm initial={p.data ?? undefined} submitLabel="Save profile" onSubmit={save} /></div>
    </div>
  );
}
