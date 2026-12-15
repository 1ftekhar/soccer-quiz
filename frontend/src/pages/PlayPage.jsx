// The category picker: the whole league, or one club. Picking one starts a quiz.
import { useEffect, useState } from "react";
import { useNavigate } from "react-router";

import { api } from "../api.js";
import { useAuth } from "../AuthContext.jsx";
import ClubBadge from "../components/ClubBadge.jsx";

// Shared card styles, with no background colour: each button adds its own.
// (Two classes that set the same thing, like bg-white and bg-pitch-700, don't
// combine: whichever comes later in Tailwind's CSS wins, whatever order you
// write them in. So never put both on one element.)
const cardBase =
  "w-full rounded-xl border-2 border-transparent p-5 text-left shadow-sm transition-colors disabled:opacity-60";
const leagueCardClass = `${cardBase} bg-pitch-700 text-white hover:border-pitch-900`;
const teamCardClass = `${cardBase} bg-white hover:border-pitch-600`;

export default function PlayPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [leagues, setLeagues] = useState(null); // null = still loading
  const [error, setError] = useState(null);
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    let ignore = false; // true if the page goes away before the reply arrives
    api("/categories")
      .then((data) => {
        if (!ignore) setLeagues(data);
      })
      .catch((err) => {
        if (!ignore) setError(err.message);
      });
    return () => {
      ignore = true;
    };
  }, []);

  async function startQuiz(leagueId, teamId = null) {
    setStarting(true);
    setError(null);
    try {
      const { quiz } = await api("/quizzes", {
        method: "POST",
        json: { league_id: leagueId, team_id: teamId },
      });
      navigate(`/quiz/${quiz.id}`);
    } catch (err) {
      setError(err.message);
      setStarting(false);
    }
  }

  return (
    <section>
      <h1 className="text-3xl font-bold text-pitch-900">Hi {user.username}, pick a category</h1>
      <p className="mt-2 text-slate-600">90 seconds on the clock. Everyone starts on easy.</p>

      {error && <p className="mt-6 rounded-md bg-red-50 p-3 text-red-700">{error}</p>}
      {!error && leagues === null && <p className="mt-6 text-slate-500">Loading…</p>}

      {leagues?.map((league) => (
        <div key={league.id} className="mt-8">
          <button
            type="button"
            // Categories without enough questions yet are shown, but can't be played.
            disabled={starting || !league.playable}
            onClick={() => startQuiz(league.id)}
            className={leagueCardClass}
          >
            <span className="text-xl font-bold">🏆 Whole {league.name}</span>
            <span className="mt-1 block text-sm text-pitch-100">
              {league.playable ? `${league.country} · every club and the league's history` : `${league.country} · coming soon`}
            </span>
          </button>

          <h2 className="mt-6 text-sm font-semibold uppercase tracking-wide text-slate-500">Or pick a club</h2>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            {league.teams.map((team) => (
              <li key={team.id}>
                <button
                  type="button"
                  disabled={starting || !team.playable}
                  onClick={() => startQuiz(league.id, team.id)}
                  className={`${teamCardClass} flex items-center gap-3`}
                >
                  <ClubBadge team={team} />
                  <span className="font-semibold text-slate-800">{team.name}</span>
                  {!team.playable && <span className="ml-auto text-xs text-slate-500">Coming soon</span>}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
