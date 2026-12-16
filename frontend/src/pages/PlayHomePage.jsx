// The Play home page: where you land after logging in. Your stats on the
// pitch, the three ways to play, and your last few games as score bugs.
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";

import { api } from "../api.js";
import { useAuth } from "../AuthContext.jsx";
import { isLight } from "../components/CodeTag.jsx";
import Logo from "../components/Logo.jsx";
import PitchHeader from "../components/PitchHeader.jsx";
import ScoreBug from "../components/ScoreBug.jsx";
import { Icon } from "../components/ui.jsx";

// Things rise into place one after another (staggerChildren).
const page = { hidden: {}, shown: { transition: { staggerChildren: 0.07 } } };
const rise = {
  hidden: { opacity: 0, y: 14 },
  shown: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.2, 0.8, 0.2, 1] } },
};

// "Good morning" before noon, "Good afternoon" until 6pm, then "Good evening".
function greeting(hour = new Date().getHours()) {
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

// Every category a quiz can start in: each playable league, and each playable club.
function playableCategories(leagues) {
  return leagues.flatMap((league) => [
    ...(league.playable ? [{ leagueId: league.id, teamId: null }] : []),
    ...league.teams.filter((team) => team.playable).map((team) => ({ leagueId: league.id, teamId: team.id })),
  ]);
}

function StatsBoard({ summary }) {
  const stats = [
    ["Games", summary?.games ?? "–"],
    ["Best", summary?.best_score ?? "–"],
    ["Right", summary?.accuracy == null ? "–" : `${summary.accuracy}%`],
    ["Streak", summary?.best_streak ?? "–"],
  ];
  return (
    <dl className="mt-4 grid grid-cols-4 divide-x divide-white/10 rounded-2xl bg-teal-900 py-3 text-center">
      {stats.map(([label, value]) => (
        <div key={label} className="flex flex-col-reverse">
          <dt className="mt-0.5 font-label text-[10px] tracking-[0.18em] text-coral-400 uppercase">{label}</dt>
          <dd className="font-score text-[28px] leading-none tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

// The three ways to play. Each card has its own tint, a solid icon tile and a
// big faded copy of the icon in its corner.
const CHOICES = [
  {
    key: "league",
    title: "League quiz",
    to: "/play/pick",
    card: "border-teal-100 bg-teal-100 text-ink",
    tile: "bg-teal-700 text-white",
    hint: "text-teal-700/80",
    arrow: "text-teal-700",
    icon: "flag",
  },
  {
    key: "team",
    title: "Team quiz",
    to: "/play/pick?view=teams",
    card: "border-[#f0dc9c] bg-[#fbefc8] text-ink",
    tile: "bg-card text-ink",
    hint: "text-[#7a6a3a]",
    arrow: "text-[#8a6d12]",
    icon: "shirt",
  },
];

function ChoiceCard({ choice, hint, onClick, busy = false, disabled = false }) {
  const body = (
    <>
      <Icon name={choice.icon} className="pointer-events-none absolute -right-4 -bottom-6 h-24 w-24 opacity-[0.12]" />
      <span className={`relative flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${choice.tile}`}>
        {choice.logo ?? <Icon name={choice.icon} className="h-6 w-6" />}
      </span>
      <span className="relative flex-1">
        <span className="block font-score text-[22px] leading-tight tracking-wide uppercase">{choice.title}</span>
        <span className={`text-xs ${choice.hint}`}>{busy ? "Kicking off…" : hint}</span>
      </span>
      <Icon name="chevron" className={`relative h-5 w-5 ${choice.arrow}`} />
    </>
  );
  const className = `relative flex h-[70px] w-full items-center gap-3 overflow-hidden rounded-2xl border pr-4 pl-2.5 text-left ${choice.card}`;
  return (
    <motion.div variants={rise} whileTap={{ scale: 0.97 }} transition={{ type: "spring", stiffness: 500, damping: 18 }}>
      {choice.to ? (
        <Link to={choice.to} className={className}>{body}</Link>
      ) : (
        <button type="button" onClick={onClick} disabled={busy || disabled} className={className}>{body}</button>
      )}
    </motion.div>
  );
}

// One finished game: the club or league in white, the points on a slanted tab
// (coral for a win, grey otherwise). The same shape as the header's score bug.
function GameBug({ game }) {
  // A white tag colour (like England's) would vanish on white, so use its trim.
  const swatch = game.colour && !isLight(game.colour) ? game.colour : game.secondary_colour ?? "#1D4D52";
  const won = game.result === "W";
  return (
    <li className="flex font-label text-xs font-semibold tracking-[0.06em]">
      <span
        className="flex flex-1 items-center gap-1.5 border border-r-0 border-sand bg-white py-1.5 pr-3.5 pl-2 text-teal-800"
        style={{ clipPath: "polygon(0 0, 100% 0, 88% 100%, 0 100%)" }}
      >
        <i aria-hidden="true" className="h-2 w-2 rounded-[2px]" style={{ background: swatch }} />
        <span title={game.name}>{game.code ?? game.name}</span>
        <span className="sr-only">: {won ? "win" : game.result === "L" ? "loss" : "draw"},</span>
      </span>
      <span
        className={`-ml-1.5 py-1.5 pr-2.5 pl-3.5 text-white ${won ? "bg-coral-500" : "bg-[#4e6365]"}`}
        style={{ clipPath: "polygon(14% 0, 100% 0, 100% 100%, 0 100%)" }}
      >
        {game.score} pts
      </span>
    </li>
  );
}

export default function PlayHomePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [summary, setSummary] = useState(null);
  const [leagues, setLeagues] = useState(null);
  const [error, setError] = useState(null);
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    let ignore = false; // true if the page goes away before the replies arrive
    // Both requests go out together.
    Promise.all([api("/me/summary"), api("/categories")])
      .then(([mine, categories]) => {
        if (ignore) return;
        setSummary(mine);
        setLeagues(categories);
      })
      .catch((err) => {
        if (!ignore) setError(err.message);
      });
    return () => {
      ignore = true;
    };
  }, []);

  // Quick play: a random playable league or club, straight into a quiz.
  async function quickPlay() {
    const options = playableCategories(leagues ?? []);
    if (options.length === 0) return;
    const pick = options[Math.floor(Math.random() * options.length)];
    setStarting(true);
    setError(null);
    try {
      const { quiz } = await api("/quizzes", {
        method: "POST",
        json: { league_id: pick.leagueId, team_id: pick.teamId },
      });
      navigate(`/quiz/${quiz.id}`);
    } catch (err) {
      setError(err.message);
      setStarting(false);
    }
  }

  const leagueCount = leagues?.length;
  const clubCount = leagues?.reduce((total, league) => total + league.teams.length, 0);
  const hints = {
    league: leagueCount ? `${leagueCount} leagues` : "Pick a league",
    team: clubCount ? `${clubCount} clubs` : "Pick a club",
  };
  const quick = {
    key: "quick",
    title: "Quick play",
    card: "border-coral-500 bg-coral-500 text-white",
    tile: "bg-white/20",
    hint: "text-white/85",
    arrow: "text-white",
    icon: "ball",
    logo: <Logo size={44} animated />,
  };

  return (
    <motion.section variants={page} initial="hidden" animate="shown">
      <PitchHeader markings="centre" logo={false}>
        <motion.div variants={rise}>
          <ScoreBug
            segments={[
              { label: "Matchday" },
              { label: summary?.overall_rank ? `#${summary.overall_rank} overall` : "No rank yet", tone: "coral" },
            ]}
          />
        </motion.div>
        <motion.div variants={rise} className="mt-5">
          <p className="font-label text-xs tracking-[0.26em] text-coral-400 uppercase">{greeting()}</p>
          <h1 className="truncate font-score text-[44px] leading-none tracking-wide">{user.username}</h1>
        </motion.div>
        <motion.div variants={rise}>
          <StatsBoard summary={summary} />
        </motion.div>
      </PitchHeader>

      {error && (
        <p role="alert" className="mt-4 rounded-2xl bg-coral-100 p-3 text-sm text-coral-700">
          {error}
        </p>
      )}

      <motion.h2 variants={rise} className="mt-5 font-label text-xs font-semibold tracking-[0.22em] text-muted uppercase">
        Pick your game
      </motion.h2>
      <div className="mt-2 space-y-2.5">
        {CHOICES.map((choice) => (
          <ChoiceCard key={choice.key} choice={choice} hint={hints[choice.key]} />
        ))}
        <ChoiceCard choice={quick} hint="A random league or club" onClick={quickPlay} busy={starting} disabled={!leagues} />
      </div>

      {summary?.recent.length > 0 && (
        <motion.div variants={rise} className="mt-5">
          <h2 className="font-label text-[11px] font-semibold tracking-[0.2em] text-muted/80 uppercase">Recent games</h2>
          <ul className="mt-2 grid grid-cols-2 gap-1.5">
            {summary.recent.map((game) => (
              <GameBug key={game.quiz_id} game={game} />
            ))}
          </ul>
        </motion.div>
      )}
    </motion.section>
  );
}
