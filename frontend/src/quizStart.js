// Opening a quiz that was just created.
//
// POST /quizzes already replies with the new quiz and its first question, so
// we hand them to the quiz page instead of making it load them again. That way
// the quiz appears at once, with no loading step in between (which used to
// make the corner logo blink after the ball was kicked into it).
//
// The hand-over rides along with the navigation (router "state"). It's only
// trusted for a few seconds: after a refresh, or going back to an old quiz,
// the page loads fresh data from the server as usual.
const FRESH_MS = 5000;

export function openQuiz(navigate, { quiz, question }) {
  navigate(`/quiz/${quiz.id}`, { state: { start: { quiz, question, at: Date.now() } } });
}

// The hand-over for this quiz, if there is a fresh one; otherwise null.
export function freshStart(state, quizId) {
  const start = state?.start;
  if (!start || String(start.quiz.id) !== String(quizId) || Date.now() - start.at > FRESH_MS) return null;
  return start;
}
