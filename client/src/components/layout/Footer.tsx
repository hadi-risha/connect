import { Link } from 'react-router-dom';
import { Logo } from '@/components/ui/Logo';

export function Footer() {
  return (
    <footer className="bg-brand text-white/70">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.5fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-4 max-w-xs text-sm leading-relaxed">
            Live one-to-one and group sessions with instructors who know their subject.
          </p>
        </div>
        <div>
          <h4 className="text-sm font-semibold text-white">Explore</h4>
          <ul className="mt-4 space-y-2 text-sm">
            <li><Link className="hover:text-white" to="/sessions">Browse sessions</Link></li>
            <li><Link className="hover:text-white" to="/how-it-works">How it works</Link></li>
            <li><Link className="hover:text-white" to="/signup">Create an account</Link></li>
          </ul>
        </div>
        <div>
          <h4 className="text-sm font-semibold text-white">Teach on Connect</h4>
          <ul className="mt-4 space-y-2 text-sm">
            <li><Link className="hover:text-white" to="/signup">Apply as an instructor</Link></li>
            <li><Link className="hover:text-white" to="/how-it-works">How instructors get paid</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10 py-5 text-center text-xs">
        <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1 px-4">
          <span>© {new Date().getFullYear()} Connect. All rights reserved.</span>
          <Link className="hover:text-white" to="/privacy">Privacy policy</Link>
          <Link className="hover:text-white" to="/terms">Terms of service</Link>
        </div>
      </div>
    </footer>
  );
}
