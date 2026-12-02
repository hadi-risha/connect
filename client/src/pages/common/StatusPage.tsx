import { Compass, ShieldAlert } from 'lucide-react';
import { LinkButton } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';

export function NotFound() {
  return (
    <div className="grid min-h-[60vh] place-items-center px-4 py-20">
      <EmptyState
        icon={Compass}
        title="We could not find that page"
        text="The link may be old, or the page may have moved. Head back home and try again."
        action={<LinkButton to="/">Back to home</LinkButton>}
      />
    </div>
  );
}

export function Unauthorized() {
  return (
    <div className="grid min-h-[60vh] place-items-center px-4 py-20">
      <EmptyState
        icon={ShieldAlert}
        title="This page is not for your account"
        text="You are signed in, but this area belongs to a different role."
        action={<LinkButton to="/">Back to home</LinkButton>}
      />
    </div>
  );
}
