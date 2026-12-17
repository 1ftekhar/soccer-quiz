// Playing a timed quiz: as many questions as you can in 90 seconds.
//
// The screen moves through these states:
//   loading  -> answering (question shown, options clickable)
//            -> feedback  (for a moment: GOAL! or a yellow card in the answer's box
//                          and in the score bug, with the seconds won or lost)
//            -> answering the next question, automatically ... or -> the results page
// Each new question slides in from the right as the old one leaves to the left.
//
// All the rules run on the server, including the clock. This page shows the
// countdown and moves to the results when it reaches zero.
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";

import { api } from "../api.js";
import { cachedCategories, categoryBall, categoryName, loadCategories } from "../categories.js";
import { freshStart } from "../quizStart.js";
import { sounds } from "../sound.js";
import { useLaunch } from "../components/Flight.jsx";
import QuestionCard from "../components/QuestionCard.jsx";
import PitchHeader from "../components/PitchHeader.jsx";
import QuizStatus from "../components/QuizStatus.jsx";
import { BottomSheet, Button } from "../components/ui.jsx";
import useCountdown, { endsAtFrom } from "../useCountdown.js";

// How long the feedback stays before the next question appears.
const NEXT_AFTER_RIGHT_MS = 1100;
const NEXT_AFTER_WRONG_MS = 1800;

export default function QuizPage() {
  const { quizId } = useParams(); // the :quizId part of the URL
  const navigate = useNavigate();
  // A quiz that was just created arrives with its data, so it shows at once.
  const location = useLocation();
  const [start] = useState(() => freshStart(location.state, quizId));

  const [quiz, setQuiz] = useState(start?.quiz ?? null); // level, streak, score, time left
  // When the clock hits zero, on this device's clock.
  const [endsAt, setEndsAt] = useState(() => (start ? endsAtFrom(start.quiz.time_left_ms) : null));
  const [question, setQuestion] = useState(start?.question ?? null); // the question on screen
  const [chosen, setChosen] = useState(null); // the letter the player clicked
  const [result, setResult] = useState(null); // the API's reply to that answer
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [leaveOpen, setLeaveOpen] = useState(false); // the "Leave this quiz?" sheet
  // "Arsenal" or "Premier League", for the score bug.
  const [name, setCategoryName] = useState(() =>
    start ? categoryName(cachedCategories() ?? [], start.quiz.league_id, start.quiz.team_id) : null,
  );
  // The ball in the corner, in the club's or league's colours, for the whole quiz
  // (the same ball that was kicked in from the picker).
  const [ball, setBall] = useState(() =>
    start ? categoryBall(cachedCategories() ?? [], start.quiz.league_id, start.quiz.team_id) : null,
  );

  // Load the quiz and its current question. Because the server remembers
  // where the player is, this also works after a page refresh.
  useEffect(() => {
    if (start) {
      sounds.kickOff(); // a brand-new quiz starts with the referee's whistle
      // The name usually came from the remembered category list; this fills
      // it in if there wasn't one yet.
      loadCategories()
        .then((categories) => {
          setCategoryName(categoryName(categories, start.quiz.league_id, start.quiz.team_id));
          setBall(categoryBall(categories, start.quiz.league_id, start.quiz.team_id));
        })
        .catch(() => {});
      return;
    }
    let ignore = false;
    async function load() {
      try {
        const summary = await api(`/quizzes/${quizId}`);
        if (summary.status === "finished") {
          navigate(`/quiz/${quizId}/results`, { replace: true });
          return;
        }
        const [current, categories] = await Promise.all([api(`/quizzes/${quizId}/question`), loadCategories()]);
        if (!ignore) {
          // The quiz only has ids; find the name in the category list.
          setCategoryName(categoryName(categories, summary.league_id, summary.team_id));
          setBall(categoryBall(categories, summary.league_id, summary.team_id));
          setQuiz(summary);
          setEndsAt(endsAtFrom(summary.time_left_ms));
          setQuestion(current);
          // A brand-new quiz starts with the referee's whistle (not after a refresh).
          if (summary.questions_answered === 0) sounds.kickOff();
        }
      } catch (err) {
        // 409: time ran out while the page was closed.
        if (!ignore && err.status === 409) {
          navigate(`/quiz/${quizId}/results`, { replace: true });
          return;
        }
        if (!ignore) setError(err.message);
      }
    }
    load();
    return () => {
      ignore = true;
    };
  }, [quizId, navigate, start]);

  const msLeft = useCountdown(endsAt);

  // The final whistle, then the results.
  // Your points fly out of the score bug into the full-time Points tile.
  const launch = useLaunch();
  const fullTime = useCallback(() => {
    sounds.fullTime();
    launch("points", document.querySelector('[data-flight="quiz-points"]'));
    navigate(`/quiz/${quizId}/results`);
  }, [quizId, navigate, launch]);

  // Time's up: go to the results. Loading them also tells the server to
  // close the quiz, if no answer has done so already.
  useEffect(() => {
    if (msLeft === 0) fullTime();
  }, [msLeft, fullTime]);

  // A tick for each of the last five seconds. secondsLeft only changes once a
  // second, so this runs once per second, not on every redraw of the clock.
  const secondsLeft = msLeft === null ? null : Math.ceil(msLeft / 1000);
  useEffect(() => {
    if (secondsLeft !== null && secondsLeft >= 1 && secondsLeft <= 5) sounds.tick();
  }, [secondsLeft]);

  async function handleAnswer(letter) {
    setChosen(letter);
    setSubmitting(true);
    try {
      const reply = await api(`/quizzes/${quizId}/answer`, {
        method: "POST",
        json: { question_id: question.id, chosen_option: letter },
      });
      setResult(reply);
      setQuiz(reply.quiz);
      if (!reply.is_correct) sounds.yellowCard();
      else if (reply.level_change === "up") sounds.levelUp();
      else sounds.goal();
      setEndsAt(endsAtFrom(reply.quiz.time_left_ms)); // the clock moved +1 s or -1 s
    } catch (err) {
      // 409 "Time is up": the answer arrived too late to count.
      if (err.status === 409) {
        fullTime();
        return;
      }
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  // After an answer, move on by itself: a short pause to enjoy a goal, a
  // little longer after a wrong answer so there's time to see the right one.
  // (The clock keeps running meanwhile, so the pauses are kept short.)
  useEffect(() => {
    if (!result) return;
    const timer = setTimeout(
      () => {
        if (result.next_question === null) {
          fullTime();
          return;
        }
        setQuestion(result.next_question);
        setChosen(null);
        setResult(null);
      },
      result.is_correct ? NEXT_AFTER_RIGHT_MS : NEXT_AFTER_WRONG_MS,
    );
    // Cleanup: if the page closes during the pause, don't move on.
    return () => clearTimeout(timer);
  }, [result, fullTime]);

  if (error) {
    return (
      <div className="rounded-3xl bg-white p-6 text-center shadow-sm">
        <p role="alert" className="rounded-2xl bg-coral-100 p-3 text-sm text-coral-700">
          {error}
        </p>
        <Link to="/play" className="press mt-4 inline-block p-2 text-sm font-medium text-teal-700 hover:underline">
          Back to categories
        </Link>
      </div>
    );
  }

  if (!quiz || !question || msLeft === null) {
    // While it loads: the pitch header with its corner ball (where a kicked
    // ball lands), and nothing below. It's usually a split second, so grey
    // placeholders would only flash.
    return (
      <div aria-label="Loading quiz">
        <PitchHeader markings="centre" ball={ball}>
          <div className="h-[104px]" />
        </PitchHeader>
      </div>
    );
  }

  // While showing feedback, the server has already counted this answer.
  const questionNumber = result ? quiz.questions_answered : quiz.questions_answered + 1;

  return (
    // The quiz fills the screen. The tab bar is hidden here, so -mb-28 gives
    // back most of the room the page keeps for it at the bottom.
    <section className="-mb-28 flex min-h-[calc(100dvh-3rem)] flex-col pb-3">
      <QuizStatus
        quiz={quiz}
        categoryName={name}
        ball={ball}
        questionNumber={questionNumber}
        msLeft={msLeft}
        result={result}
        onLeave={() => setLeaveOpen(true)}
      />

      {/* mode="wait": the old question slides out before the new one slides in. */}
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={question.id}
          className="mt-3 flex flex-1 flex-col"
          initial={{ opacity: 0, x: 40 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -40 }}
          transition={{ duration: 0.25, ease: [0.2, 0.8, 0.2, 1] }}
        >
          <QuestionCard
            question={question}
            chosen={chosen}
            result={result}
            submitting={submitting}
            onAnswer={handleAnswer}
          />
        </motion.div>
      </AnimatePresence>

      <BottomSheet open={leaveOpen} onClose={() => setLeaveOpen(false)} label="Leave this quiz?">
        <h2 className="font-score text-[34px] leading-none tracking-wide">Leave this quiz?</h2>
        <p className="mt-2 text-[15px] text-muted">
          The clock keeps running without you. Your points so far still count.
        </p>
        <Button onClick={() => setLeaveOpen(false)} className="mt-6" autoFocus>
          Keep playing
        </Button>
        <Button variant="outline" onClick={() => navigate("/play")} className="mt-3">
          Leave
        </Button>
      </BottomSheet>
    </section>
  );
}
