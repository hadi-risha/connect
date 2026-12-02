import { Outlet } from 'react-router-dom';
import { Header } from './Header';
import { Footer } from './Footer';
import { AnnouncementBanner } from './AnnouncementBanner';
import { AssistantLauncher } from './AssistantLauncher';

export function PublicLayout() {
  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <AnnouncementBanner />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
      <AssistantLauncher />
    </div>
  );
}
