// Full time: the end of a quiz, as a match result. A pitch header with
// "FULL TIME" in the score bug and a big scoreboard (YOU 12 – 4 QUIZ: right
// answers against wrong ones), then a match report.
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";

import { api } from "../api.js";
import { openQuiz } from "../quizStart.js";
import { categoryName, loadCategories } from "../categories.js";
import CountUp from "../components/CountUp.jsx";
import { TABLE_BAND, useLandingRef, useReveal } from "../components/Flight.jsx";
import LevelBars from "../components/LevelBars.jsx";
import PitchHeader from "../components/PitchHeader.jsx";
import ScoreBug from "../components/ScoreBug.jsx";
import { Button } from "../components/ui.jsx";
import { formatClock } from "../useCountdown.js";

// A timed quiz has no maximum score, so the verdict follows accuracy instead.
function verdict(correct, answered) {
  if (answered === 0) return "No shots taken";
  const accuracy = correct / answered;
  if (accuracy === 1) return "Clean sheet!";
  if (accuracy >= 0.8) return "Man of the match!";
  if (accuracy >= 0.5) return "Solid performance";
  return "Back to training";
}

// The page builds up in order: header, scoreboard, then the report one stat at a time.
const page = { hidden: {}, shown: { transition: { staggerChildren: 0.07 } } };
const rise = {
  hidden: { opacity: 0, y: 14 },
  shown: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.2, 0.8, 0.2, 1] } },
};

// `highlight`: the Points tile, in coral so it stands out from the others.
function Stat({ label, highlight = false, children, landingRef, flight }) {
  return (
    <motion.div
      ref={landingRef}
      data-flight={flight}
      variants={rise}
      className={`rounded-2xl border px-3.5 py-2 ${highlight ? "border-coral-500 bg-coral-500 text-white" : "border-sand bg-white"}`}
    >
      <dt className={`font-label text-[11px] tracking-[0.16em] uppercase ${highlight ? "text-white/80" : "text-muted"}`}>
        {label}
      </dt>
      <dd className="mt-0.5 flex h-6 items-center font-score text-[24px] leading-none tracking-wide">{children}</dd>
    </motion.div>
  );
}

// Yellow cards, one per wrong answer (after 6, a number instead, so they fit the tile).
function Cards({ count }) {
  if (count === 0) return "0";
  if (count > 6) {
    return (
      <span className="flex items-center gap-2">
        <span className="inline-block h-6 w-4 rotate-6 rounded-[2px] bg-card" aria-hidden="true" />× {count}
      </span>
    );
  }
  return (
    <span className="flex gap-1" aria-label={`${count} yellow cards`}>
      {Array.from({ length: count }, (_, i) => (
        <motion.span
          key={i}
          initial={{ scale: 0, rotate: -20 }}
          animate={{ scale: 1, rotate: 6 }}
          transition={{ type: "spring", stiffness: 400, damping: 14, delay: 0.6 + i * 0.08 }}
          className="inline-block h-6 w-4 rounded-[2px] bg-card"
        />
      ))}
    </span>
  );
}

function Message({ children }) {
  return <div className="mt-6 rounded-3xl border border-sand bg-white p-6 text-center">{children}</div>;
}

export default function ResultsPage() {
  const { quizId } = useParams();
  const navigate = useNavigate();
  const reveal = useReveal();
  const landPoints = useLandingRef("points"); // your points, flying in from the quiz
  const [quiz, setQuiz] = useState(null);
  const [name, setName] = useState(null); // "Arsenal", for the score bug
  const [error, setError] = useState(null);
  const [restarting, setRestarting] = useState(false);
  const [restartError, setRestartError] = useState(null);

  useEffect(() => {
    let ignore = false;
    Promise.all([api(`/quizzes/${quizId}`), loadCategories()])
      .then(([data, categories]) => {
        if (ignore) return;
        setQuiz(data);
        setName(categoryName(categories, data.league_id, data.team_id));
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
    return <div className="-mx-5 -mt-8 h-64 animate-pulse bg-teal-700" aria-label="Loading results" />;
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
  const wrong = answered - correct;
  const accuracy = answered === 0 ? 0 : Math.round((correct / answered) * 100);
  const playedMs = new Date(quiz.finished_at) - new Date(quiz.started_at);
  // Play again: a new quiz in the same league or club, straight away.
  async function playAgain() {
    setRestarting(true);
    setRestartError(null);
    try {
      // The corner ball opens the new quiz (the ball reveal) while it's created.
      const [started] = await Promise.all([
        api("/quizzes", { method: "POST", json: { league_id: quiz.league_id, team_id: quiz.team_id } }),
        reveal(document.querySelector("[data-corner-ball]")),
      ]);
      openQuiz(navigate, started);
    } catch (err) {
      setRestartError(err.message);
      setRestarting(false);
    }
  }

  const leaderboardLink = quiz.team_id ? `/leaderboard?team_id=${quiz.team_id}` : `/leaderboard?league_id=${quiz.league_id}`;

  return (
    <motion.section variants={page} initial="hidden" animate="shown">
      <PitchHeader markings="centre" className="pb-5">
        <ScoreBug segments={[{ label: name ?? "Quiz" }, { label: "Full time", tone: "coral" }]} />
        <motion.h1 variants={rise} className="mt-3.5 font-score text-[32px] leading-none tracking-wide">
          {verdict(correct, answered)}
        </motion.h1>

        {/* The scoreboard: your right answers against the quiz's "goals", your wrong ones. */}
        <motion.div
          variants={{ hidden: { opacity: 0, scale: 0.9 }, shown: { opacity: 1, scale: 1 } }}
          transition={{ type: "spring", stiffness: 300, damping: 20 }}
          className="mt-3 rounded-2xl bg-teal-900 px-4 pt-2.5 pb-3 text-center"
        >
          <div className="flex justify-around font-label text-[11px] tracking-[0.2em] text-teal-100/70 uppercase">
            <span>You</span>
            <span>Quiz</span>
          </div>
          <p className="flex items-center justify-center gap-5 font-score text-[56px] leading-[0.95]">
            <span className="text-coral-500">
              <CountUp value={correct} from={0} duration={1} />
            </span>
            <span className="text-white/25">–</span>
            <span>
              <CountUp value={wrong} from={0} duration={1} />
            </span>
          </p>
          <p className="text-xs text-teal-100/70">
            right – wrong · {formatClock(playedMs)} played
          </p>
        </motion.div>
      </PitchHeader>

      <motion.h2 variants={rise} className="mt-4 font-label text-xs tracking-[0.2em] text-muted uppercase">
        Match report
      </motion.h2>

      {/* Possession: the share of answers you got right. */}
      <motion.div variants={rise} className="mt-2">
        <div className="flex items-baseline justify-between">
          <span className="font-score text-2xl tracking-wide">{accuracy}%</span>
          <span className="font-label text-[11px] tracking-[0.16em] text-muted uppercase">Possession</span>
          <span className="font-score text-2xl tracking-wide text-coral-500">{100 - accuracy}%</span>
        </div>
        <div className="mt-1.5 flex h-2.5 overflow-hidden rounded-full bg-coral-400">
          <motion.div
            className="h-full bg-teal-700"
            initial={{ width: "50%" }}
            animate={{ width: `${accuracy}%` }}
            transition={{ duration: 1, ease: [0.2, 0.8, 0.2, 1], delay: 0.4 }}
          />
        </div>
      </motion.div>

      <dl className="mt-3 grid grid-cols-2 gap-2">
        <Stat label="Points" highlight landingRef={landPoints} flight="points-tile">
          <CountUp value={quiz.score} from={0} duration={1.2} />
        </Stat>
        <Stat label="Top level">
          <LevelBars level={quiz.highest_level} tone="light" className="[&>span]:text-base" />
        </Stat>
        <Stat label="Cards">
          <Cards count={wrong} />
        </Stat>
        <Stat label="Best streak">{quiz.best_streak}</Stat>
      </dl>

      <motion.div variants={rise} className="mt-4 space-y-2.5">
        {restartError && (
          <p role="alert" className="rounded-2xl bg-coral-100 p-3 text-sm text-coral-700">
            {restartError}
          </p>
        )}
        <Button onClick={playAgain} disabled={restarting} className="py-3! text-lg!">
          {restarting ? "Kicking off…" : "Play again"}
        </Button>
        {/* Opens the leaderboard for the category just played. */}
        <Button
          variant="outline"
          onClick={async () => {
            // The corner ball opens the Table, where your row lights up.
            await reveal(document.querySelector("[data-corner-ball]"), { band: TABLE_BAND });
            navigate(leaderboardLink, { state: { celebrate: Date.now() } });
          }}
          className="py-3! text-lg!"
        >
          See the leaderboard
        </Button>
      </motion.div>
    </motion.section>
  );
}
