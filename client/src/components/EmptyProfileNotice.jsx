import { Link } from 'react-router-dom';

// Shown instead of the form when there is nothing to analyse (or tailor) yet.
export default function EmptyProfileNotice({
  reason = 'We analyse your saved profile, so add your CV first.',
}) {
  return (
    <section className="card upload-nudge">
      <h2>Your profile is empty</h2>
      <p>{reason}</p>
      <p>
        <Link className="btn btn--primary" to="/upload">
          Upload your CV
        </Link>{' '}
        or <Link to="/profile">fill in your profile by hand</Link>
      </p>
    </section>
  );
}
