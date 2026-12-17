// The Play home page: where you land after logging in. Your stats on the
// pitch, the three ways to play, and your last few games as score bugs.
import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";

import { api } from "../api.js";
import { openQuiz } from "../quizStart.js";
import { loadCategories } from "../categories.js";
import { slideIn } from "../motion.js";
import { useAuth } from "../AuthContext.jsx";
import { isLight } from "../components/CodeTag.jsx";
import CountUp from "../components/CountUp.jsx";
import { PICKER_BAND, useCancelFlight, useLaunch, useReveal } from "../components/Flight.jsx";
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
  // [label, number or null, suffix]. Each number counts up from 0, one after another.
  const stats = [
    ["Games", summary?.games ?? null, ""],
    ["Best", summary?.best_score ?? null, ""],
    ["Right", summary?.accuracy ?? null, "%"],
    ["Streak", summary?.best_streak ?? null, ""],
  ];
  return (
    <dl className="mt-4 grid grid-cols-4 divide-x divide-white/10 rounded-2xl bg-teal-900 py-3 text-center">
      {stats.map(([label, value, suffix], i) => (
        <div key={label} className="flex flex-col-reverse">
          <dt className="mt-0.5 font-label text-[10px] tracking-[0.18em] text-coral-400 uppercase">{label}</dt>
          <dd className="font-score text-[28px] leading-none tabular-nums">
            {value === null ? "–" : <CountUp value={value} from={0} duration={0.9} delay={0.2 + i * 0.12} suffix={suffix} />}
          </dd>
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

// onGo(to): for League quiz and Team quiz, the page's own exit before opening the picker.
function ChoiceCard({ choice, hint, onClick, onGo, busy = false, disabled = false }) {
  // The icon tile flies to the picker's corner badge (see Flight.jsx).
  const tileRef = useRef(null);
  const body = (
    <>
      <Icon name={choice.icon} className="pointer-events-none absolute -right-4 -bottom-6 h-24 w-24 opacity-[0.12]" />
      <span ref={tileRef} className={`relative flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${choice.tile}`}>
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
    <motion.div variants={slideIn} whileTap={{ scale: 0.97 }} transition={{ type: "spring", stiffness: 500, damping: 18 }}>
      {choice.to ? (
        <Link
          to={choice.to}
          onClick={(event) => {
            event.preventDefault();
            onGo(choice.to, `choice-${choice.key}`, tileRef.current);
          }}
          className={className}
        >
          {body}
        </Link>
      ) : (
        // Quick play hands over its ball (the tile's logo) to be kicked.
        <button type="button" onClick={() => onClick(tileRef.current.firstElementChild)} disabled={busy || disabled} className={className}>
          {body}
        </button>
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
  // Opening a picker: the cards drift left and fade, then the picker opens.
  const [leaving, setLeaving] = useState(false);
  const cornerRef = useRef(null); // the empty top-right corner, where flights head first
  const launch = useLaunch();
  const cancelFlight = useCancelFlight();
  const reveal = useReveal();
  // League quiz / Team quiz: the icon flies to the corner over this page while
  // the cards drift away; the picker opens as it arrives.
  function go(to, key, tile) {
    setLeaving(true);
    // The icon flies into the corner, then the same ball reveal as starting a
    // quiz opens the picker from there (the icon stays on top as it grows).
    launch(key, tile, {
      via: cornerRef.current,
      onArrive: () => reveal(cornerRef.current, { band: PICKER_BAND }).then(() => navigate(to)),
    });
  }
  const [summary, setSummary] = useState(null);
  const [leagues, setLeagues] = useState(null);
  const [error, setError] = useState(null);
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    let ignore = false; // true if the page goes away before the replies arrive
    // Both requests go out together.
    Promise.all([api("/me/summary"), loadCategories()])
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
  // Quick play: the ball is kicked into the corner while the quiz is created;
  // the quiz opens once both are done, and its corner ball takes over.
  async function quickPlay(ball) {
    const options = playableCategories(leagues ?? []);
    if (options.length === 0) return;
    const pick = options[Math.floor(Math.random() * options.length)];
    setStarting(true);
    setLeaving(true);
    setError(null);
    const arrived = new Promise((resolve) => launch("corner-ball", ball, { via: cornerRef.current, kick: true, onArrive: resolve }));
    try {
      const [started] = await Promise.all([
        api("/quizzes", { method: "POST", json: { league_id: pick.leagueId, team_id: pick.teamId } }),
        arrived,
      ]);
      await reveal(cornerRef.current); // the ball opens the quiz
      openQuiz(navigate, started);
    } catch (err) {
      cancelFlight("corner-ball");
      setError(err.message);
      setStarting(false);
      setLeaving(false);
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
      <PitchHeader markings="centre" logo={false} cornerRef={cornerRef}>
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
      <motion.div
        className="mt-2 space-y-2.5"
        animate={leaving ? { opacity: 0, x: -40 } : { opacity: 1, x: 0 }}
        transition={{ duration: 0.16, ease: "easeIn" }}
      >
        {CHOICES.map((choice) => (
          <ChoiceCard key={choice.key} choice={choice} hint={hints[choice.key]} onGo={go} />
        ))}
        <ChoiceCard choice={quick} hint="A random league or club" onClick={quickPlay} busy={starting} disabled={!leagues} />
      </motion.div>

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
