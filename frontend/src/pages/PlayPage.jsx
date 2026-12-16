// The picker, opened from the Play home page: a pitch header, then Leagues
// (a list) or Teams (a grid of tiles). Picking one starts a quiz.
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";

import { api } from "../api.js";
import { useAuth } from "../AuthContext.jsx";
import CodeTag from "../components/CodeTag.jsx";
import PitchHeader from "../components/PitchHeader.jsx";
import ScoreBug from "../components/ScoreBug.jsx";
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

// The rows and tiles appear one after another (staggerChildren), rising into place.
const list = { hidden: {}, shown: { transition: { staggerChildren: 0.05 } } };
const item = {
  hidden: { opacity: 0, y: 12 },
  shown: { opacity: 1, y: 0, transition: { duration: 0.35, ease: [0.2, 0.8, 0.2, 1] } },
};

// What a tapped row or tile does: a springy squeeze (whileTap). The one
// starting a quiz is highlighted; categories without enough questions are faded.
function tapProps(playable, busy) {
  return {
    whileTap: playable && !busy ? { scale: 0.96 } : undefined,
    transition: { type: "spring", stiffness: 500, damping: 18 },
    disabled: !playable || busy,
  };
}

function Soon() {
  return <span className="font-label text-[11px] tracking-[0.12em] text-muted uppercase">Soon</span>;
}

// Leagues: one white "team sheet" card, a row per league.
function LeagueList({ leagues, busy, startingKey, onStart }) {
  return (
    <motion.ul
      variants={list}
      initial="hidden"
      animate="shown"
      exit={{ opacity: 0, y: -8 }}
      className="divide-y divide-sand/70 overflow-hidden rounded-3xl border border-sand bg-white"
    >
      {leagues.map((league) => {
        const key = `league-${league.id}`;
        return (
          <motion.li key={league.id} variants={item}>
            <motion.button
              type="button"
              {...tapProps(league.playable, busy)}
              onClick={() => onStart(key, league.id)}
              className={`flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition-colors ${
                startingKey === key ? "bg-coral-100" : "enabled:hover:bg-teal-50/60"
              } ${league.playable ? "" : "opacity-50"}`}
            >
              <CodeTag code={league.short_name} colour={league.colour} trim={league.secondary_colour} />
              <span className="min-w-0 flex-1 font-label text-[15px] font-medium tracking-wide uppercase">
                {league.name}
              </span>
              {league.playable ? (
                <span className="flex items-center gap-0.5 font-score text-base tracking-wider text-coral-500">
                  Play <Icon name="chevron" className="h-4 w-4 text-muted" />
                </span>
              ) : (
                <Soon />
              )}
            </motion.button>
          </motion.li>
        );
      })}
    </motion.ul>
  );
}

// Teams: grouped under each league, two white tiles to a row.
function TeamGrid({ leagues, busy, startingKey, onStart }) {
  return (
    <motion.div variants={list} initial="hidden" animate="shown" exit={{ opacity: 0, y: -8 }} className="space-y-5">
      {leagues.map((league) => (
        <section key={league.id}>
          <motion.h2 variants={item} className="mb-2 px-1 font-label text-xs tracking-[0.18em] text-muted uppercase">
            {league.name}
          </motion.h2>
          <ul className="grid grid-cols-2 gap-2.5">
            {league.teams.map((team) => {
              const key = `team-${team.id}`;
              return (
                <motion.li key={team.id} variants={item}>
                  <motion.button
                    type="button"
                    {...tapProps(team.playable, busy)}
                    onClick={() => onStart(key, league.id, team.id)}
                    className={`flex h-full min-h-16 w-full items-center gap-3 rounded-2xl border bg-white p-3 text-left transition-colors ${
                      startingKey === key ? "border-coral-500" : "border-sand enabled:hover:border-teal-100"
                    } ${team.playable ? "" : "opacity-50"}`}
                  >
                    <CodeTag code={team.short_name} colour={team.colour} trim={team.secondary_colour} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-label text-[13px] leading-tight font-medium tracking-wide uppercase">
                        {team.name}
                      </span>
                      {!team.playable && <Soon />}
                    </span>
                  </motion.button>
                </motion.li>
              );
            })}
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
        <div key={n} className="h-14 animate-pulse rounded-2xl bg-sand/50" />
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
      <PitchHeader markings={view === "teams" ? "box" : "centre"}>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {/* Back to the Play home page. */}
            <Link
              to="/play"
              aria-label="Back"
              className="press flex h-8 w-8 items-center justify-center rounded-full bg-white/15"
            >
              <Icon name="chevron" className="h-4 w-4 rotate-180" />
            </Link>
            <ScoreBug segments={[{ label: `Hi ${user.username}` }, { label: "90s · ±1s", tone: "coral" }]} />
          </div>
          {/* The rules, opened in a bottom sheet. */}
          <motion.button
            type="button"
            onClick={() => setRulesOpen(true)}
            whileTap={{ scale: 0.92 }}
            className="flex items-center gap-1 rounded-full bg-white/15 px-3 py-1.5 font-label text-xs tracking-wider uppercase"
          >
            <Icon name="info" className="h-3.5 w-3.5" /> Rules
          </motion.button>
        </div>
        {/* The heading changes with the toggle; the new one slides in. */}
        <AnimatePresence mode="wait" initial={false}>
          <motion.h1
            key={view}
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -16 }}
            transition={{ duration: 0.25 }}
            className="mt-7 font-score text-[44px] leading-[0.95] tracking-wide"
          >
            {view === "teams" ? "Pick your club" : "Pick your league"}
          </motion.h1>
        </AnimatePresence>
      </PitchHeader>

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
            (view === "leagues" ? <LeagueList key="leagues" {...lists} /> : <TeamGrid key="teams" {...lists} />)}
        </AnimatePresence>
      </div>

      <BottomSheet open={rulesOpen} onClose={() => setRulesOpen(false)} label="How to play">
        <h2 className="font-score text-[34px] leading-none tracking-wide">How to play</h2>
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
