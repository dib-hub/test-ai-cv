import { Link } from 'react-router-dom';
import ApiStatus from '../components/ApiStatus.jsx';
import { useAuth } from '../auth/AuthContext.jsx';

const features = [
  {
    title: 'ATS score',
    text: 'See how applicant tracking systems read your CV, with a clear score and the flaws holding it back.',
  },
  {
    title: 'AI improvements',
    text: 'Get stronger, clearer bullet points rewritten from your own experience. No made-up details.',
  },
  {
    title: 'Job tailoring',
    text: 'Paste any job description and get a version of your CV matched to that role.',
  },
];

// The only public, indexable page (no useNoIndex here on purpose).
export default function Landing() {
  const { user } = useAuth();

  return (
    <>
      <main>
        <section className="hero">
          <h1>ATS-ready CVs in minutes</h1>
          <p className="hero__pitch">
            Upload your CV, get an ATS score and its flaws, let AI improve it, then tailor it to any
            job.
          </p>
          <div className="hero__actions">
            {user ? (
              <Link className="btn btn--primary" to="/dashboard">
                Go to dashboard
              </Link>
            ) : (
              <>
                <Link className="btn btn--primary" to="/register">
                  Register
                </Link>
                <Link className="btn btn--ghost" to="/login">
                  Log in
                </Link>
              </>
            )}
          </div>
        </section>

        <section className="features" aria-label="Features">
          {features.map((feature) => (
            <article key={feature.title} className="card">
              <h2>{feature.title}</h2>
              <p>{feature.text}</p>
            </article>
          ))}
        </section>
      </main>

      <footer className="footer">
        <p>Built live at the DibHub webinar</p>
        <ApiStatus />
      </footer>
    </>
  );
}
