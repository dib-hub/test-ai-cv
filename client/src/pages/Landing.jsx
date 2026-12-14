import ApiStatus from '../components/ApiStatus.jsx';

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

export default function Landing() {
  return (
    <div className="page">
      <header className="nav">
        <span className="logo">AI CV Parser</span>
        <ApiStatus />
      </header>

      <main>
        <section className="hero">
          <h1>ATS-ready CVs in minutes</h1>
          <p className="hero__pitch">
            Upload your CV, get an ATS score and its flaws, let AI improve it, then tailor it to any
            job.
          </p>
          <div className="hero__actions">
            <button className="btn btn--primary" disabled title="Coming in v1">
              Register
            </button>
            <button className="btn btn--ghost" disabled title="Coming in v1">
              Login
            </button>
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

      <footer className="footer">Built live at the DibHub webinar</footer>
    </div>
  );
}
