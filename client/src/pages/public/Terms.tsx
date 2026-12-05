import { LegalPage } from '@/components/ui/LegalPage';

const sections = [
  {
    title: 'Using Connect',
    body: (
      <p>Connect lets students book live sessions with instructors. By creating an account or using the site you agree to these terms. You must give true information, keep your password private, and be old enough to form a contract where you live.</p>
    ),
  },
  {
    title: 'Bookings and payment',
    body: (
      <>
        <p>When you pick a time, your seat is held for 15 minutes while you pay. If you do not finish paying, the seat is released.</p>
        <p>This site runs in test mode. Payments are made with Stripe test cards and no real money is charged or paid out.</p>
      </>
    ),
  },
  {
    title: 'Cancellations and refunds',
    body: (
      <ul className="list-disc space-y-1 pl-6">
        <li>More than 24 hours before the start: full refund.</li>
        <li>Between 24 and 2 hours before: 50% refund.</li>
        <li>Less than 2 hours before: no refund.</li>
        <li>If an instructor or an administrator cancels, you always get a full refund.</li>
      </ul>
    ),
  },
  {
    title: 'Attendance',
    body: <p>A student counts as attending after being in the video call for at least half of the session. Otherwise the booking is marked as a no show.</p>,
  },
  {
    title: 'Instructors',
    body: <p>People who want to teach apply from their account and an administrator reviews the application. Instructors are responsible for the sessions they publish and must teach them as described.</p>,
  },
  {
    title: 'Behaving well',
    body: (
      <p>Be respectful in chat and in calls. Do not harass others, post unlawful or inappropriate content, send spam, or try to break the service. Messages can be reported, and administrators can remove content and block accounts. Blocking an account cancels and refunds its upcoming sessions.</p>
    ),
  },
  {
    title: 'The support assistant',
    body: <p>The assistant is automated and can make mistakes. Check important details, such as refund rules, on this site before relying on them.</p>,
  },
  {
    title: 'No guarantees',
    body: <p>Connect is a portfolio project and is provided as it is, without any promise that it will always be available or free of errors. To the extent the law allows, we are not liable for losses from using it.</p>,
  },
  {
    title: 'Changes and contact',
    body: <p>We may update these terms and will change the date at the top when we do. Questions can be raised on the project page at github.com/hadi-risha/connect.</p>,
  },
];

export default function Terms() {
  return (
    <LegalPage
      title="Terms of service"
      intro="The simple rules for using Connect as a student or an instructor."
      sections={sections}
    />
  );
}
