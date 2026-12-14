// For now, this page proves the frontend can talk to the backend: it loads
// the categories from the API. In Step 12 it becomes the category picker.
import { useEffect, useState } from "react";

import { api } from "../api.js";

export default function HomePage() {
  const [leagues, setLeagues] = useState(null); // null = still loading
  const [error, setError] = useState(null);

  useEffect(() => {
    // useEffect runs after the page first renders: the right time to fetch data.
    let ignore = false; // set to true if the page goes away before the reply arrives

    api("/categories")
      .then((data) => {
        if (!ignore) setLeagues(data);
      })
      .catch((err) => {
        if (!ignore) setError(err.message);
      });

    // Cleanup: runs when the page is removed (or before the effect re-runs).
    return () => {
      ignore = true;
    };
  }, []); // [] = run once, when the page appears

  return (
    <section>
      <h1 className="text-3xl font-bold text-pitch-900">Test your Premier League knowledge</h1>
      <p className="mt-2 text-slate-600">
        Answer 10 questions. Get 3 right in a row and they get harder. Hard questions are worth more.
      </p>

      <div className="mt-8 rounded-xl bg-white p-6 shadow-sm">
        <h2 className="font-semibold text-slate-700">Categories from the API</h2>

        {error && <p className="mt-3 rounded-md bg-red-50 p-3 text-red-700">{error}</p>}

        {!error && leagues === null && <p className="mt-3 text-slate-500">Loading…</p>}

        {leagues?.map((league) => (
          <div key={league.id} className="mt-3">
            <p className="font-medium">{league.name}</p>
            <ul className="mt-1 flex flex-wrap gap-2">
              {league.teams.map((team) => (
                <li key={team.id} className="rounded-full bg-pitch-100 px-3 py-1 text-sm text-pitch-800">
                  {team.name}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
