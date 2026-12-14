import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { useNoIndex } from '../hooks/useNoIndex.js';
import { usePageTitle } from '../hooks/usePageTitle.js';
import { isProfileEmpty } from '../lib/profile.js';
import { setAtPath } from '../lib/profilePath.js';
import Alert from '../components/Alert.jsx';
import Loading from '../components/Loading.jsx';
import ScoreCard from '../components/ats/ScoreCard.jsx';
import BreakdownBar from '../components/ats/BreakdownBar.jsx';
import KeywordChips from '../components/ats/KeywordChips.jsx';
import HighlightedText from '../components/ats/HighlightedText.jsx';
import FlawList from '../components/ats/FlawList.jsx';
import SuggestionCard from '../components/ats/SuggestionCard.jsx';
import AnalyzeForm from '../components/ats/AnalyzeForm.jsx';
import EmptyProfileNotice from '../components/EmptyProfileNotice.jsx';

export default function Analyze() {
  useNoIndex();
  usePageTitle('ATS check');

  const [profile, setProfile] = useState(null);
  const [loadError, setLoadError] = useState('');

  // The form
  const [targetRole, setTargetRole] = useState('frontend');
  const [jobDescription, setJobDescription] = useState('');

  // The results
  const [result, setResult] = useState(null);
  const [previousScore, setPreviousScore] = useState(null);
  const [analysing, setAnalysing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  // The exact body of the last analysis, so "Save" can re-run with the same inputs
  // even if the form was edited in the meantime.
  const [lastRequest, setLastRequest] = useState(null);

  // What the user decided per suggestion: { s1: { status: 'accepted', text: '…' }, s2: { status: 'rejected' } }
  const [decisions, setDecisions] = useState({});

  useEffect(() => {
    api('/profile')
      .then((data) => setProfile(data.profile))
      .catch((err) => setLoadError(err.message));
  }, []);

  async function runAnalysis(body) {
    setError('');
    setAnalysing(true);
    try {
      const data = await api('/cv/analyze', { method: 'POST', body });
      setResult(data);
      setLastRequest(body);
      setDecisions({}); // new suggestions, so start fresh
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    } finally {
      setAnalysing(false);
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    setPreviousScore(null); // a fresh analysis, nothing to compare with

    // Only send a job description if there is one: it's optional.
    const body = { targetRole };
    if (jobDescription.trim()) body.jobDescription = jobDescription.trim();
    runAnalysis(body);
  }

  function decide(id, decision) {
    setDecisions({ ...decisions, [id]: decision });
  }

  function undo(id) {
    const next = { ...decisions };
    delete next[id];
    setDecisions(next);
  }

  // The accepted suggestions applied to a copy of the profile.
  // Worked out from `decisions` every render, so Undo needs no extra code.
  const accepted = (result?.suggestions ?? []).filter(
    (s) => decisions[s.id]?.status === 'accepted',
  );
  const editedProfile = accepted.reduce(
    (current, s) => setAtPath(current, s.path, decisions[s.id].text),
    profile,
  );

  async function saveAccepted() {
    setError('');
    setSaving(true);
    try {
      const data = await api('/profile', { method: 'PUT', body: editedProfile });
      setProfile(data.profile);
      // Analyse again with the same role and job description, then show "old → new".
      const oldScore = result.score;
      const ok = await runAnalysis(lastRequest);
      if (ok) setPreviousScore(oldScore);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  const busy = analysing || saving;
  const ready = profile && !isProfileEmpty(profile);

  // One <main> and <h1> for every state, so the page doesn't jump while loading.
  return (
    <main className="narrow-page">
      <h1>ATS check</h1>
      <p className="muted">
        See how an applicant tracking system reads your CV. AI gives judgement, code gives
        consistency.
      </p>

      {/* ---------- Loading / empty profile ---------- */}
      <Alert>{loadError}</Alert>
      {!profile && !loadError && <Loading text="Loading your profile…" />}
      {profile && isProfileEmpty(profile) && <EmptyProfileNotice />}

      {/* ---------- Form + results ---------- */}
      {ready && (
        <AnalyzeForm
          targetRole={targetRole}
          onTargetRoleChange={setTargetRole}
          jobDescription={jobDescription}
          onJobDescriptionChange={setJobDescription}
          onSubmit={handleSubmit}
          disabled={busy}
        />
      )}

      {busy && <Loading text="Analysing your CV… this can take 10–20 seconds" />}
      <Alert>{error}</Alert>

      {result && !busy && (
        <div className="results">
          {result.aiError && (
            <Alert type="warning">
              AI part unavailable — score uses code checks only. {result.aiError}
            </Alert>
          )}

          <div className="results__top">
            <ScoreCard score={result.score} previousScore={previousScore} />
            <BreakdownBar breakdown={result.breakdown} />
          </div>

          <KeywordChips keywords={result.breakdown.keywords} />
          <FlawList flaws={result.flaws} />

          <section className="suggestions">
            <h2>Suggested improvements ({result.suggestions.length})</h2>
            <p className="muted small">
              Accepted changes are only saved to your profile when you press Save.
            </p>
            <ul className="suggestions__list">
              {result.suggestions.map((s) => (
                <SuggestionCard
                  key={s.id}
                  suggestion={s}
                  status={decisions[s.id]?.status ?? 'pending'}
                  onAccept={(text) => decide(s.id, { status: 'accepted', text })}
                  onReject={() => decide(s.id, { status: 'rejected' })}
                  onUndo={() => undo(s.id)}
                />
              ))}
            </ul>
          </section>

          {accepted.length > 0 && (
            <div className="save-bar">
              <button className="btn btn--primary" type="button" onClick={saveAccepted}>
                Save accepted changes ({accepted.length})
              </button>
            </div>
          )}

          <HighlightedText text={result.cvText} matches={result.matches} />
        </div>
      )}
    </main>
  );
}
