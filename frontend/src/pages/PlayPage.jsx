// Logged-in only (see ProtectedRoute in App.jsx). For now it lists the
// categories from the API; in Step 12 it becomes the category picker.
import { useEffect, useState } from "react";

import { api } from "../api.js";
import { useAuth } from "../AuthContext.jsx";

export default function PlayPage() {
  const { user } = useAuth();
  const [leagues, setLeagues] = useState(null); // null = still loading
  const [error, setError] = useState(null);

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

  return (
    <section>
      <h1 className="text-3xl font-bold text-pitch-900">Hi {user.username}, pick a category</h1>
      <p className="mt-2 text-slate-600">The quiz itself arrives in the next step.</p>

      <div className="mt-8 rounded-xl bg-white p-6 shadow-sm">
        {error && <p className="rounded-md bg-red-50 p-3 text-red-700">{error}</p>}
        {!error && leagues === null && <p className="text-slate-500">Loading…</p>}
        {leagues?.map((league) => (
          <div key={league.id}>
            <p className="font-medium">{league.name}</p>
            <ul className="mt-2 flex flex-wrap gap-2">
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
