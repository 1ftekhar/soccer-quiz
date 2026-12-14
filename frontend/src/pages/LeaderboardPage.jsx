// The leaderboard: each player's best score, with an optional category filter.
//
// The filter lives in the URL (?league_id=1 or ?team_id=2), not only in React
// state. That way a filtered view can be shared or bookmarked, the Back
// button works, and other pages can link straight to a filtered view.
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";

import { api } from "../api.js";
import { useAuth } from "../AuthContext.jsx";
import LevelBadge from "../components/LevelBadge.jsx";

const MEDALS = { 1: "🥇", 2: "🥈", 3: "🥉" };

// Turns the URL's search params into the dropdown's value, and back.
// Dropdown values look like "all", "league:1" or "team:2".
function filterFromParams(params) {
  if (params.get("team_id")) return `team:${params.get("team_id")}`;
  if (params.get("league_id")) return `league:${params.get("league_id")}`;
  return "all";
}

function paramsFromFilter(filter) {
  const [kind, id] = filter.split(":");
  if (kind === "team") return { team_id: id };
  if (kind === "league") return { league_id: id };
  return {};
}

function formatDate(isoString) {
  return new Date(isoString).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

export default function LeaderboardPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const filter = filterFromParams(searchParams);

  const [leagues, setLeagues] = useState([]);
  const [entries, setEntries] = useState(null); // null = loading
  const [error, setError] = useState(null);

  // The categories, for the dropdown. Loaded once.
  useEffect(() => {
    let ignore = false;
    api("/categories")
      .then((data) => {
        if (!ignore) setLeagues(data);
      })
      .catch(() => {}); // the "All quizzes" view still works without them
    return () => {
      ignore = true;
    };
  }, []);

  // The scores. Re-loaded whenever the filter (the URL) changes.
  useEffect(() => {
    let ignore = false;
    setEntries(null);
    setError(null);
    const query = new URLSearchParams({ limit: "20", ...paramsFromFilter(filter) });
    api(`/leaderboard?${query}`)
      .then((data) => {
        if (!ignore) setEntries(data);
      })
      .catch((err) => {
        if (!ignore) setError(err.message);
      });
    return () => {
      ignore = true;
    };
  }, [filter]);

  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-pitch-900">Leaderboard</h1>
          <p className="mt-1 text-slate-600">Each player's best score.</p>
        </div>

        <label className="text-sm font-medium text-slate-700">
          Category
          <select
            value={filter}
            onChange={(event) => setSearchParams(paramsFromFilter(event.target.value))}
            className="mt-1 block rounded-md border border-slate-300 bg-white px-3 py-2 focus:border-pitch-600 focus:outline-none"
          >
            <option value="all">All quizzes</option>
            {leagues.map((league) => (
              <optgroup key={league.id} label={league.name}>
                <option value={`league:${league.id}`}>Whole {league.name}</option>
                {league.teams.map((team) => (
                  <option key={team.id} value={`team:${team.id}`}>
                    {team.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
      </div>

      <div className="mt-6 overflow-hidden rounded-xl bg-white shadow-sm">
        {error && <p className="m-4 rounded-md bg-red-50 p-3 text-red-700">{error}</p>}
        {!error && entries === null && <p className="p-6 text-slate-500">Loading…</p>}
        {entries?.length === 0 && (
          <p className="p-6 text-center text-slate-500">No finished quizzes here yet. Be the first!</p>
        )}

        {entries?.length > 0 && (
          <table className="w-full text-left">
            <thead className="bg-pitch-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">#</th>
                <th className="px-4 py-3">Player</th>
                <th className="px-4 py-3 text-right">Score</th>
                {/* Less important columns are hidden on small screens. */}
                <th className="hidden px-4 py-3 sm:table-cell">Highest level</th>
                <th className="hidden px-4 py-3 sm:table-cell">Date</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry) => {
                const isMe = entry.username === user?.username;
                return (
                  <tr key={entry.rank} className={`border-t border-slate-100 ${isMe ? "bg-amber-50 font-semibold" : ""}`}>
                    <td className="px-4 py-3">{MEDALS[entry.rank] ?? entry.rank}</td>
                    <td className="px-4 py-3">
                      {entry.username}
                      {isMe && <span className="ml-2 text-xs text-amber-700">(you)</span>}
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-pitch-800">{entry.score}</td>
                    <td className="hidden px-4 py-3 sm:table-cell">
                      <LevelBadge level={entry.highest_level} />
                    </td>
                    <td className="hidden px-4 py-3 text-sm text-slate-500 sm:table-cell">
                      {formatDate(entry.finished_at)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
