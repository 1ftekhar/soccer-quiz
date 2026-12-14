// Playing a quiz, one question at a time.
//
// The screen moves through these states:
//   loading  -> answering (question shown, options clickable)
//            -> feedback  (right/wrong shown, "Next question" button)
//            -> answering the next question ... or -> the results page
//
// All the rules run on the server. This page only shows what the API says.
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";

import { api } from "../api.js";
import AnswerFeedback from "../components/AnswerFeedback.jsx";
import QuestionCard from "../components/QuestionCard.jsx";
import QuizStatus from "../components/QuizStatus.jsx";

export default function QuizPage() {
  const { quizId } = useParams(); // the :quizId part of the URL
  const navigate = useNavigate();

  const [quiz, setQuiz] = useState(null); // level, streak, score, progress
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
          setQuestion(current);
        }
      } catch (err) {
        if (!ignore) setError(err.message);
      }
    }
    load();
    return () => {
      ignore = true;
    };
  }, [quizId, navigate]);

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
    } catch (err) {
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

  if (!quiz || !question) {
    return <p className="text-slate-500">Loading quiz…</p>;
  }

  // While showing feedback, the server has already counted this answer.
  const questionNumber = result ? quiz.questions_answered : quiz.questions_answered + 1;

  return (
    <section className="space-y-4">
      <QuizStatus quiz={quiz} questionNumber={questionNumber} />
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
