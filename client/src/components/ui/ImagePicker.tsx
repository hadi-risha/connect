import { useId, useRef, useState } from 'react';
import { ImagePlus, Loader2, Trash2 } from 'lucide-react';
import { uploadImage } from '@/lib/upload';

/** Pick a picture, see it, replace or remove it. The upload happens as soon as a file is chosen. */
export function ImagePicker({ label, value, onChange, folder, shape = 'wide', maxSide, hint }: {
  label: string;
  value?: string;
  onChange: (url: string | undefined) => void;
  folder: string;
  shape?: 'wide' | 'round';
  maxSide?: number;
  hint?: string;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const pick = async (file?: File) => {
    if (!file) return;
    setBusy(true); setError('');
    try { onChange(await uploadImage(file, { folder, maxSide })); }
    catch (e) { setError(e instanceof Error ? e.message : 'Upload failed'); }
    finally { setBusy(false); if (input.current) input.current.value = ''; }
  };

  const box = shape === 'round' ? 'size-24 rounded-full' : 'aspect-[16/9] w-full max-w-sm rounded-2xl';
  return (
    <div>
      <p className="mb-1.5 text-sm font-medium text-ink">{label}</p>
      <div className="flex flex-wrap items-center gap-4">
        <label htmlFor={id} className={`group relative grid cursor-pointer place-items-center overflow-hidden border border-dashed border-line bg-surface-2 text-muted transition hover:border-accent ${box}`}>
          {value ? <img src={value} alt="" className="size-full object-cover" /> : (
            <span className="flex flex-col items-center gap-1 text-xs"><ImagePlus className="size-6" aria-hidden /> Add picture</span>
          )}
          {busy ? <span className="absolute inset-0 grid place-items-center bg-black/50 text-white"><Loader2 className="size-6 animate-spin" aria-label="Uploading" /></span> : null}
        </label>
        <input ref={input} id={id} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
        {value && !busy ? (
          <button type="button" onClick={() => onChange(undefined)} className="inline-flex items-center gap-2 text-sm text-muted hover:text-coral"><Trash2 className="size-4" aria-hidden /> Remove</button>
        ) : null}
      </div>
      {error ? <p role="alert" className="mt-1.5 text-sm text-coral">{error}</p> : hint ? <p className="mt-1.5 text-sm text-muted">{hint}</p> : null}
    </div>
  );
}
