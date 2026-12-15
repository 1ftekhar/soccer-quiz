// The landing page: what the game is, and a way in.
import { Link } from "react-router";

import { useAuth } from "../AuthContext.jsx";

const buttonClass = "inline-block rounded-md px-5 py-2.5 font-semibold transition-colors";

export default function HomePage() {
  const { user } = useAuth();

  return (
    <section className="text-center">
      <p className="text-6xl">⚽</p>
      <h1 className="mt-4 text-4xl font-bold text-pitch-900">Test your Premier League knowledge</h1>
      <ul className="mx-auto mt-6 max-w-md space-y-2 text-left text-slate-700">
        <li>⏱ 90 seconds to answer as many as you can, about the whole league or one club</li>
        <li>➕ A right answer adds a second, a wrong one takes a second away</li>
        <li>📈 Get 3 right in a row and the questions get harder</li>
        <li>⭐ Easy = 1 point, medium = 2, hard = 3</li>
        <li>🏆 Climb the leaderboard with your best score</li>
      </ul>

      <div className="mt-8 flex justify-center gap-3">
        {user ? (
          <Link to="/play" className={`${buttonClass} bg-pitch-700 text-white hover:bg-pitch-800`}>
            Play now, {user.username}
          </Link>
        ) : (
          <>
            <Link to="/register" className={`${buttonClass} bg-pitch-700 text-white hover:bg-pitch-800`}>
              Sign up to play
            </Link>
            <Link
              to="/login"
              className={`${buttonClass} border border-pitch-700 text-pitch-700 hover:bg-pitch-100`}
            >
              Log in
            </Link>
          </>
        )}
      </div>
    </section>
  );
}
