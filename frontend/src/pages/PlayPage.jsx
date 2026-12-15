// The home screen once you're logged in: pick Leagues or Teams, then a
// category. Picking one starts a quiz.
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";

import { api } from "../api.js";
import { useAuth } from "../AuthContext.jsx";
import ClubBadge from "../components/ClubBadge.jsx";
import { BottomSheet, Button, Icon, SegmentedToggle } from "../components/ui.jsx";

const VIEWS = [
  { value: "leagues", label: "Leagues" },
  { value: "teams", label: "Teams" },
];

const RULES = [
  ["clock", "You start with 90 seconds. Answer as many questions as you can."],
  ["play", "A right answer adds a second. A wrong one takes a second away."],
  ["trophy", "Get 3 right in a row and the questions get harder: easy, then medium, then hard."],
  ["info", "Easy is worth 1 point, medium 2 and hard 3. Your best score goes on the leaderboard."],
];

// The cards appear one after another (staggerChildren), rising into place.
const list = { hidden: {}, shown: { transition: { staggerChildren: 0.05 } } };
const item = {
  hidden: { opacity: 0, y: 12 },
  shown: { opacity: 1, y: 0, transition: { duration: 0.35, ease: [0.2, 0.8, 0.2, 1] } },
};

// A tappable card. It bounces when pressed (whileTap with a springy
// transition), and the one being started gets a coral outline.
function CategoryCard({ onClick, playable, busy, starting, className = "", children }) {
  return (
    <motion.button
      type="button"
      variants={item}
      whileTap={playable && !busy ? { scale: 0.95 } : undefined}
      transition={{ type: "spring", stiffness: 500, damping: 18 }}
      onClick={onClick}
      disabled={!playable || busy}
      className={`w-full rounded-3xl border-2 bg-white text-left shadow-[0_2px_12px_rgb(29_77_82/0.06)] transition-colors ${
        starting ? "border-coral-500" : "border-transparent enabled:hover:border-teal-100"
      } ${playable ? "" : "opacity-55"} ${className}`}
    >
      {children}
    </motion.button>
  );
}

function SoonPill() {
  return <span className="rounded-full bg-sand/60 px-2.5 py-1 text-[11px] font-medium text-muted">Soon</span>;
}

function LeagueList({ leagues, busy, startingKey, onStart }) {
  return (
    <motion.ul variants={list} initial="hidden" animate="shown" exit={{ opacity: 0, y: -8 }} className="space-y-3">
      {leagues.map((league) => (
        <li key={league.id}>
          <CategoryCard
            playable={league.playable}
            busy={busy}
            starting={startingKey === `league-${league.id}`}
            onClick={() => onStart(`league-${league.id}`, league.id)}
            className="flex items-center gap-4 p-4"
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-teal-700 text-white">
              <Icon name="trophy" className="h-6 w-6" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-serif text-xl leading-tight">{league.name}</span>
              <span className="mt-0.5 block text-[13px] text-muted">
                {league.country} · {league.playable ? `${league.question_count} questions` : "coming soon"}
              </span>
            </span>
            {league.playable ? <Icon name="chevron" className="h-5 w-5 text-muted" /> : <SoonPill />}
          </CategoryCard>
        </li>
      ))}
    </motion.ul>
  );
}

function TeamList({ leagues, busy, startingKey, onStart }) {
  return (
    <motion.div variants={list} initial="hidden" animate="shown" exit={{ opacity: 0, y: -8 }} className="space-y-6">
      {leagues.map((league) => (
        <section key={league.id}>
          <motion.h2 variants={item} className="mb-2.5 px-1 text-xs font-semibold tracking-wider text-muted uppercase">
            {league.name}
          </motion.h2>
          <ul className="grid grid-cols-2 gap-3">
            {league.teams.map((team) => (
              <li key={team.id}>
                <CategoryCard
                  playable={team.playable}
                  busy={busy}
                  starting={startingKey === `team-${team.id}`}
                  onClick={() => onStart(`team-${team.id}`, league.id, team.id)}
                  className="flex h-full flex-col items-start gap-2.5 p-3.5"
                >
                  <span className="flex w-full items-start justify-between">
                    <ClubBadge team={team} size={40} />
                    {!team.playable && <SoonPill />}
                  </span>
                  <span className="text-sm leading-snug font-medium">{team.name}</span>
                </CategoryCard>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </motion.div>
  );
}

// Grey placeholders that pulse while the categories load.
function LoadingCards() {
  return (
    <div className="space-y-3" aria-label="Loading categories">
      {[0, 1, 2].map((n) => (
        <div key={n} className="h-20 animate-pulse rounded-3xl bg-sand/50" />
      ))}
    </div>
  );
}

export default function PlayPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [leagues, setLeagues] = useState(null); // null = still loading
  const [error, setError] = useState(null);
  const [startingKey, setStartingKey] = useState(null); // which card is starting a quiz
  const [rulesOpen, setRulesOpen] = useState(false);

  // Leagues or Teams lives in the URL (?view=teams), like the leaderboard's
  // filter: Back returns to the same view after a quiz.
  const [searchParams, setSearchParams] = useSearchParams();
  const view = searchParams.get("view") === "teams" ? "teams" : "leagues";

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

  function changeView(next) {
    // replace: switching the toggle shouldn't fill up the Back button's history.
    setSearchParams(next === "teams" ? { view: "teams" } : {}, { replace: true });
  }

  async function startQuiz(key, leagueId, teamId = null) {
    setStartingKey(key);
    setError(null);
    try {
      const { quiz } = await api("/quizzes", {
        method: "POST",
        json: { league_id: leagueId, team_id: teamId },
      });
      navigate(`/quiz/${quiz.id}`);
    } catch (err) {
      setError(err.message);
      setStartingKey(null);
    }
  }

  const lists = { leagues, busy: startingKey !== null, startingKey, onStart: startQuiz };

  return (
    <section>
      <motion.header initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
        <p className="text-sm text-muted">Hi {user.username} 👋</p>
        <h1 className="mt-1 font-serif text-[32px] leading-tight">What's your game today?</h1>
      </motion.header>

      {/* The rules, in short. Tapping opens the full version in a bottom sheet. */}
      <motion.button
        type="button"
        onClick={() => setRulesOpen(true)}
        whileTap={{ scale: 0.97 }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1, transition: { delay: 0.1 } }}
        className="mt-5 flex w-full items-center gap-2 rounded-full bg-coral-100 py-2 pr-3 pl-4 text-left text-[13px] font-medium text-coral-700"
      >
        <Icon name="clock" className="h-4 w-4 shrink-0" />
        <span className="flex-1">90s clock · +1s right · −1s wrong</span>
        <span className="flex items-center gap-1 text-xs">
          Rules <Icon name="chevron" className="h-3.5 w-3.5" />
        </span>
      </motion.button>

      <div className="mt-5">
        <SegmentedToggle id="play-view" options={VIEWS} value={view} onChange={changeView} />
      </div>

      {error && (
        <p role="alert" className="mt-5 rounded-2xl bg-coral-100 p-3 text-sm text-coral-700">
          {error}
        </p>
      )}

      <div className="mt-5">
        {leagues === null && !error && <LoadingCards />}
        {/* mode="wait": the old list animates out before the new one comes in. */}
        <AnimatePresence mode="wait" initial={false}>
          {leagues &&
            (view === "leagues" ? <LeagueList key="leagues" {...lists} /> : <TeamList key="teams" {...lists} />)}
        </AnimatePresence>
      </div>

      <BottomSheet open={rulesOpen} onClose={() => setRulesOpen(false)} label="How to play">
        <h2 className="font-serif text-[26px]">How to play</h2>
        <ul className="mt-4 space-y-3.5">
          {RULES.map(([icon, text]) => (
            <li key={icon} className="flex gap-3 text-[15px] leading-snug">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-teal-50 text-teal-700">
                <Icon name={icon} className="h-4.5 w-4.5" />
              </span>
              <span className="pt-1">{text}</span>
            </li>
          ))}
        </ul>
        <Button onClick={() => setRulesOpen(false)} className="mt-6" autoFocus>
          Got it
        </Button>
      </BottomSheet>
    </section>
  );
}
