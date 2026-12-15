// Playing a timed quiz: as many questions as you can in 90 seconds.
//
// The screen moves through these states:
//   loading  -> answering (question shown, options clickable)
//            -> feedback  (right/wrong shown, a panel with "Next question")
//            -> answering the next question ... or -> the results page
// Each new question slides in from the right as the old one leaves to the left.
//
// All the rules run on the server, including the clock. This page shows the
// countdown and moves to the results when it reaches zero.
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";

import { api } from "../api.js";
import AnswerFeedback from "../components/AnswerFeedback.jsx";
import QuestionCard from "../components/QuestionCard.jsx";
import QuizStatus from "../components/QuizStatus.jsx";
import { BottomSheet, Button } from "../components/ui.jsx";
import useCountdown, { endsAtFrom } from "../useCountdown.js";

export default function QuizPage() {
  const { quizId } = useParams(); // the :quizId part of the URL
  const navigate = useNavigate();

  const [quiz, setQuiz] = useState(null); // level, streak, score, time left
  const [endsAt, setEndsAt] = useState(null); // when the clock hits zero, on this device's clock
  const [question, setQuestion] = useState(null); // the question on screen
  const [chosen, setChosen] = useState(null); // the letter the player clicked
  const [result, setResult] = useState(null); // the API's reply to that answer
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [timeChange, setTimeChange] = useState(null); // the last "+1s"/"−1s", for its float-up animation
  const [leaveOpen, setLeaveOpen] = useState(false); // the "Leave this quiz?" sheet

  // Load the quiz and its current question. Because the server remembers
  // where the player is, this also works after a page refresh.
  useEffect(() => {
    let ignore = false;
    async function load() {
      try {
        const summary = await api(`/quizzes/${quizId}`);
        if (summary.status === "finished") {
          navigate(`/quiz/${quizId}/results`, { replace: true });
          return;
        }
        const current = await api(`/quizzes/${quizId}/question`);
        if (!ignore) {
          setQuiz(summary);
          setEndsAt(endsAtFrom(summary.time_left_ms));
          setQuestion(current);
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
  }, [quizId, navigate]);

  const msLeft = useCountdown(endsAt);

  // Time's up: go to the results. Loading them also tells the server to
  // close the quiz, if no answer has done so already.
  useEffect(() => {
    if (msLeft === 0) navigate(`/quiz/${quizId}/results`);
  }, [msLeft, quizId, navigate]);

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
      setEndsAt(endsAtFrom(reply.quiz.time_left_ms)); // the clock moved +1 s or -1 s
      if (reply.seconds_change !== 0) {
        setTimeChange({ key: question.id, seconds: reply.seconds_change });
      }
    } catch (err) {
      // 409 "Time is up": the answer arrived too late to count.
      if (err.status === 409) {
        navigate(`/quiz/${quizId}/results`);
        return;
      }
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  function handleNext() {
    if (result.next_question === null) {
      navigate(`/quiz/${quizId}/results`);
      return;
    }
    setQuestion(result.next_question);
    setChosen(null);
    setResult(null);
  }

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
    // Grey placeholders shaped like the screen, pulsing while it loads.
    return (
      <div className="animate-pulse space-y-6" aria-label="Loading quiz">
        <div className="h-10 rounded-full bg-sand/50" />
        <div className="h-16 rounded-2xl bg-sand/50" />
        <div className="grid grid-cols-2 gap-3">
          {[0, 1, 2, 3].map((n) => (
            <div key={n} className="h-28 rounded-3xl bg-sand/50" />
          ))}
        </div>
      </div>
    );
  }

  // While showing feedback, the server has already counted this answer.
  const questionNumber = result ? quiz.questions_answered : quiz.questions_answered + 1;

  return (
    // Extra room at the bottom while the feedback panel covers it.
    <section className={result ? "pb-36" : undefined}>
      <QuizStatus
        quiz={quiz}
        questionNumber={questionNumber}
        msLeft={msLeft}
        timeChange={timeChange}
        onLeave={() => setLeaveOpen(true)}
      />

      {/* mode="wait": the old question slides out before the new one slides in. */}
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={question.id}
          className="mt-3"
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

      <AnimatePresence>
        {result && <AnswerFeedback key={question.id} question={question} result={result} onNext={handleNext} />}
      </AnimatePresence>

      <BottomSheet open={leaveOpen} onClose={() => setLeaveOpen(false)} label="Leave this quiz?">
        <h2 className="font-serif text-[26px]">Leave this quiz?</h2>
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
