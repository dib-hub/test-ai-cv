import { Link } from 'react-router-dom';
import ApiStatus from '../components/ApiStatus.jsx';
import { useAuth } from '../auth/AuthContext.jsx';
import { usePageTitle } from '../hooks/usePageTitle.js';

// The four steps of the app, in order.
const steps = [
  {
    title: 'Upload',
    text: 'Drop in your CV as a PDF or DOCX. The AI reads it and fills in your profile, and you check every field before saving.',
  },
  {
    title: 'ATS score',
    text: 'See how applicant tracking systems read your CV: a score out of 100, the keywords you hit and miss, and what is holding you back.',
  },
  {
    title: 'Improve',
    text: 'Get clearer, stronger bullet points rewritten from your own experience. You accept or reject each one, and nothing is made up.',
  },
  {
    title: 'Tailor',
    text: 'Paste a job ad and get a version of your CV matched to that role, with the before-and-after score. Download it as a PDF.',
  },
];

// The only public, indexable page (no useNoIndex here on purpose).
export default function Landing() {
  usePageTitle();
  const { user } = useAuth();

  return (
    <>
      <main>
        <section className="hero">
          <h1>ATS-ready CVs in minutes</h1>
          <p className="hero__pitch">
            Upload your CV, see your ATS score, let AI improve it, then tailor it to every job you
            apply for. Built for students chasing internships and first jobs.
          </p>
          <div className="hero__actions">
            {user ? (
              <Link className="btn btn--primary" to="/dashboard">
                Go to dashboard
              </Link>
            ) : (
              <>
                <Link className="btn btn--primary" to="/register">
                  Get started
                </Link>
                <Link className="btn btn--ghost" to="/login">
                  Log in
                </Link>
              </>
            )}
          </div>
        </section>

        <section aria-labelledby="how-it-works">
          <h2 id="how-it-works" className="section-title">
            How it works
          </h2>
          <ol className="steps">
            {steps.map((step, index) => (
              <li key={step.title} className="card step">
                <span className="step__number" aria-hidden="true">
                  {index + 1}
                </span>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </li>
            ))}
          </ol>
        </section>
      </main>

      <footer className="footer">
        <p>Built live at the DibHub webinar</p>
        <ApiStatus />
      </footer>
    </>
  );
}
