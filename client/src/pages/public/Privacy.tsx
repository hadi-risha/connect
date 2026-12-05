import { LegalPage } from '@/components/ui/LegalPage';

const sections = [
  {
    title: 'What we collect',
    body: (
      <>
        <p>When you create an account we store your name, email address and a hashed password (we never keep the password itself). If you sign in with Google we receive your name, email address and profile picture from Google.</p>
        <p>As you use Connect we also store what you add yourself: your profile photo, bio and time zone, your bookings and payment status, your chat messages, your questions to the support assistant, and, if you teach, your sessions and weekly hours.</p>
      </>
    ),
  },
  {
    title: 'How we use it',
    body: (
      <p>Only to run the service: signing you in, booking and refunding sessions, sending sign-up codes and booking emails, showing your chats and notifications, and answering questions in the support assistant. We do not sell your data and we do not show advertising.</p>
    ),
  },
  {
    title: 'Payments',
    body: (
      <p>Card payments are handled by Stripe. Your card details go straight to Stripe and never reach our servers. We keep only the payment reference and status. This site runs Stripe in test mode, so no real money is charged.</p>
    ),
  },
  {
    title: 'Services that process your data',
    body: (
      <ul className="list-disc space-y-1 pl-6">
        <li>MongoDB Atlas stores the database.</li>
        <li>Stripe processes payments.</li>
        <li>Brevo sends emails such as sign-up codes and booking confirmations.</li>
        <li>ImageKit stores uploaded pictures.</li>
        <li>Google handles Google sign-in and powers the support assistant (your questions to the assistant are sent to Google's Gemini API).</li>
        <li>Metered provides the relay used for video calls. Video and audio travel directly between participants and are not recorded or stored.</li>
        <li>Render and Vercel host the site.</li>
      </ul>
    ),
  },
  {
    title: 'Cookies',
    body: (
      <p>We use one cookie that keeps you signed in (a refresh token). It is needed for the site to work. We use no tracking or advertising cookies. We also save your light or dark theme choice in your browser.</p>
    ),
  },
  {
    title: 'How long we keep it',
    body: (
      <p>We keep your account data for as long as your account exists. Chat messages and bookings stay so that the other people involved keep their own history.</p>
    ),
  },
  {
    title: 'Your choices',
    body: (
      <p>You can change your name, photo, bio, time zone and password from your profile. To ask for a copy of your data or to have your account deleted, open an issue on the project page at github.com/hadi-risha/connect and we will deal with it.</p>
    ),
  },
  {
    title: 'About this site',
    body: (
      <p>Connect is a portfolio project built to demonstrate a full-stack e-learning platform. Please do not enter information you would not want stored in a demo.</p>
    ),
  },
];

export default function Privacy() {
  return (
    <LegalPage
      title="Privacy policy"
      intro="This explains what Connect stores about you, why, and who else handles it."
      sections={sections}
    />
  );
}
