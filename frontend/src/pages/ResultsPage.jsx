// The end of a quiz: a trophy, a headline, a ring showing how many answers
// were right with the score counting up inside it, and four stats.
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";

import { api } from "../api.js";
import CountUp from "../components/CountUp.jsx";
import LevelBadge from "../components/LevelBadge.jsx";
import ScoreRing from "../components/ScoreRing.jsx";
import { Button, Icon } from "../components/ui.jsx";
import { formatClock } from "../useCountdown.js";

// A timed quiz has no maximum score, so the headline follows accuracy instead.
function headline(correct, answered) {
  if (answered === 0) return "Time's up!";
  const accuracy = correct / answered;
  if (accuracy === 1) return "Flawless!";
  if (accuracy >= 0.8) return "Brilliant!";
  if (accuracy >= 0.5) return "Good game!";
  return "Keep practising!";
}

// The page builds up in order: trophy, headline, ring, then the stats one by one.
const page = { hidden: {}, shown: { transition: { staggerChildren: 0.08 } } };
const rise = {
  hidden: { opacity: 0, y: 14 },
  shown: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.2, 0.8, 0.2, 1] } },
};

function Stat({ icon, iconClass, label, children }) {
  return (
    <motion.div variants={rise} className="rounded-3xl bg-white p-4 shadow-[0_2px_12px_rgb(29_77_82/0.06)]">
      <dt className="flex items-center gap-2 text-xs font-medium text-muted">
        <span className={`flex h-6 w-6 items-center justify-center rounded-full ${iconClass}`}>
          <Icon name={icon} className="h-3.5 w-3.5" />
        </span>
        {label}
      </dt>
      <dd className="mt-2 font-serif text-[28px] leading-none">{children}</dd>
    </motion.div>
  );
}

function Message({ children }) {
  return <div className="rounded-3xl bg-white p-6 text-center shadow-sm">{children}</div>;
}

export default function ResultsPage() {
  const { quizId } = useParams();
  const navigate = useNavigate();
  const [quiz, setQuiz] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let ignore = false;
    api(`/quizzes/${quizId}`)
      .then((data) => {
        if (!ignore) setQuiz(data);
      })
      .catch((err) => {
        if (!ignore) setError(err.message);
      });
    return () => {
      ignore = true;
    };
  }, [quizId]);

  if (error) {
    return (
      <Message>
        <p role="alert" className="rounded-2xl bg-coral-100 p-3 text-sm text-coral-700">
          {error}
        </p>
      </Message>
    );
  }
  if (!quiz) {
    return <div className="mx-auto mt-10 h-48 w-48 animate-pulse rounded-full bg-sand/50" aria-label="Loading results" />;
  }
  if (quiz.status !== "finished") {
    return (
      <Message>
        <p>This quiz isn't finished yet.</p>
        <Link to={`/quiz/${quizId}`} className="press mt-3 inline-block p-2 font-medium text-teal-700 hover:underline">
          Carry on playing
        </Link>
      </Message>
    );
  }

  const answered = quiz.questions_answered;
  const correct = quiz.correct_answers;
  const share = answered === 0 ? 0 : correct / answered;
  const playedMs = new Date(quiz.finished_at) - new Date(quiz.started_at);
  const leaderboardLink = quiz.team_id ? `/leaderboard?team_id=${quiz.team_id}` : `/leaderboard?league_id=${quiz.league_id}`;

  return (
    <motion.section variants={page} initial="hidden" animate="shown" className="flex flex-col items-center text-center">
      <motion.span
        variants={{ hidden: { scale: 0, rotate: -20 }, shown: { scale: 1, rotate: 0 } }}
        transition={{ type: "spring", stiffness: 300, damping: 12 }}
        className="flex h-14 w-14 items-center justify-center rounded-full bg-coral-100 text-coral-700"
      >
        <Icon name="trophy" className="h-7 w-7" />
      </motion.span>

      <motion.h1 variants={rise} className="mt-4 font-serif text-[34px] leading-tight">
        {headline(correct, answered)}
      </motion.h1>
      <motion.p variants={rise} className="mt-1 text-sm text-muted">
        {answered} {answered === 1 ? "question" : "questions"} in {formatClock(playedMs)}
      </motion.p>

      <motion.div variants={rise} className="mt-7">
        <ScoreRing share={share}>
          <span className="font-serif text-[52px] leading-none text-teal-700">
            <CountUp value={quiz.score} from={0} duration={1.2} />
          </span>
          <span className="mt-1 text-sm text-muted">{quiz.score === 1 ? "point" : "points"}</span>
        </ScoreRing>
      </motion.div>
      <motion.p variants={rise} className="mt-3 text-sm font-medium text-coral-700">
        {Math.round(share * 100)}% correct
      </motion.p>

      <dl className="mt-7 grid w-full grid-cols-2 gap-3 text-left">
        <Stat icon="check" iconClass="bg-teal-50 text-right" label="Correct">
          {correct}
        </Stat>
        <Stat icon="close" iconClass="bg-coral-100 text-wrong" label="Wrong">
          {answered - correct}
        </Stat>
        <Stat icon="clock" iconClass="bg-coral-100 text-coral-700" label="Time played">
          {formatClock(playedMs)}
        </Stat>
        <Stat icon="arrowUp" iconClass="bg-teal-50 text-teal-700" label="Highest level">
          <span className="inline-block pt-1.5">
            <LevelBadge level={quiz.highest_level} />
          </span>
        </Stat>
      </dl>

      <motion.div variants={rise} className="mt-7 w-full space-y-3">
        <Button onClick={() => navigate("/play")}>Play again</Button>
        {/* Opens the leaderboard for the category just played. */}
        <Button variant="outline" onClick={() => navigate(leaderboardLink)}>
          See the leaderboard
        </Button>
      </motion.div>
    </motion.section>
  );
}
