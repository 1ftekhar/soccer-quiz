// Playing a timed quiz: as many questions as you can in 90 seconds.
//
// The screen moves through these states:
//   loading  -> answering (question shown, options clickable)
//            -> feedback  (right/wrong shown, "Next question" button)
//            -> answering the next question ... or -> the results page
//
// All the rules run on the server, including the clock. This page shows the
// countdown and moves to the results when it reaches zero.
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";

import { api } from "../api.js";
import AnswerFeedback from "../components/AnswerFeedback.jsx";
import QuestionCard from "../components/QuestionCard.jsx";
import QuizStatus from "../components/QuizStatus.jsx";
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
      <div className="rounded-xl bg-white p-6 shadow-sm">
        <p className="rounded-md bg-red-50 p-3 text-red-700">{error}</p>
        <Link to="/play" className="mt-4 inline-block font-medium text-pitch-700 underline">
          Back to categories
        </Link>
      </div>
    );
  }

  if (!quiz || !question || msLeft === null) {
    return <p className="text-slate-500">Loading quiz…</p>;
  }

  // While showing feedback, the server has already counted this answer.
  const questionNumber = result ? quiz.questions_answered : quiz.questions_answered + 1;

  return (
    <section className="space-y-4">
      <QuizStatus quiz={quiz} questionNumber={questionNumber} msLeft={msLeft} />
      <QuestionCard
        question={question}
        chosen={chosen}
        result={result}
        submitting={submitting}
        onAnswer={handleAnswer}
      />
      {result && <AnswerFeedback result={result} onNext={handleNext} />}
    </section>
  );
}
