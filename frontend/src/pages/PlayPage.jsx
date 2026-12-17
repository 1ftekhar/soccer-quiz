// The picker, opened from the Play home page: a pitch header, then Leagues
// (a list) or Teams (a grid of tiles). Picking one starts a quiz.
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";

import { api } from "../api.js";
import { openQuiz } from "../quizStart.js";
import { cachedCategories, loadCategories } from "../categories.js";
import { slideIn } from "../motion.js";
import CodeTag, { tintStyle } from "../components/CodeTag.jsx";
import Flag from "../components/Flag.jsx";
import { ballColours, useCancelFlight, useLandingRef, useLaunch, useReveal } from "../components/Flight.jsx";
import { RingBadge } from "../components/Logo.jsx";
import PitchHeader from "../components/PitchHeader.jsx";
import ScoreBug from "../components/ScoreBug.jsx";
import { Icon } from "../components/ui.jsx";


// The rows and tiles slide in from the left one after another (staggerChildren).
const list = { hidden: {}, shown: { transition: { staggerChildren: 0.05, delayChildren: 0.05 } } };
const item = slideIn;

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

// Leagues: a white card per league, with its country's flag as a block on the left.
function LeagueList({ leagues, busy, startingKey, onStart }) {
  return (
    <motion.ul
      variants={list}
      initial="hidden"
      animate="shown"
      exit={{ opacity: 0, y: -8 }}
      className="space-y-2.5"
    >
      {leagues.map((league) => {
        const key = `league-${league.id}`;
        return (
          <motion.li key={league.id} variants={item}>
            <motion.button
              type="button"
              {...tapProps(league.playable, busy)}
              // The flag (the button's first child) flies into the quiz's score bug.
              onClick={(event) =>
                onStart(key, league.id, null, event.currentTarget.firstElementChild, ballColours(league.colour, league.secondary_colour))
              }
              className={`flex h-[62px] w-full items-stretch overflow-hidden rounded-2xl border border-sand bg-white text-left transition-shadow ${
                startingKey === key ? "ring-2 ring-coral-500" : ""
              } ${league.playable ? "" : "opacity-50"}`}
            >
              <Flag
                code={league.short_name}
                colour={league.colour}
                trim={league.secondary_colour}
                className="w-14 shrink-0 border-r border-sand"
              />
              <span className="flex min-w-0 flex-1 flex-col justify-center pl-3.5">
                <span className="font-score text-[19px] leading-tight tracking-wide uppercase">{league.name}</span>
                {league.country && (
                  <span className="font-label text-[10px] tracking-[0.18em] text-muted uppercase">{league.country}</span>
                )}
              </span>
              <span className="flex items-center pr-4">
                {league.playable ? <Icon name="chevron" className="h-5 w-5 text-coral-500" /> : <Soon />}
              </span>
            </motion.button>
          </motion.li>
        );
      })}
    </motion.ul>
  );
}

// Teams: grouped under each league, two tiles to a row, each tinted in its club's colours.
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
                    onClick={(event) =>
                      onStart(key, league.id, team.id, event.currentTarget.firstElementChild, ballColours(team.colour, team.secondary_colour))
                    }
                    style={tintStyle(team.colour, team.secondary_colour)}
                    className={`flex h-full min-h-16 w-full items-center gap-3 rounded-2xl border p-3 text-left ${
                      startingKey === key ? "ring-2 ring-coral-500" : ""
                    } ${team.playable ? "" : "opacity-50"}`}
                  >
                    <CodeTag code={team.short_name} colour={team.colour} trim={team.secondary_colour} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-score text-[14px] leading-tight tracking-wide uppercase">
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
  const navigate = useNavigate();
  // null = still loading; a copy kept from Play home shows at once.
  const [leagues, setLeagues] = useState(cachedCategories);
  const [error, setError] = useState(null);
  const [startingKey, setStartingKey] = useState(null); // which card is starting a quiz

  // League quiz or Team quiz, chosen on the Play home page, lives in the URL
  // (?view=teams): Back returns to the same list after a quiz. There's no
  // switch here, so each list shows only its own kind of category.
  const [searchParams] = useSearchParams();
  const view = searchParams.get("view") === "teams" ? "teams" : "leagues";
  // The Play home card's icon lands in the corner badge; the tapped flag or
  // tag takes off for the quiz page.
  const landLeague = useLandingRef("choice-league");
  const landTeam = useLandingRef("choice-team");
  const launch = useLaunch();
  const cancelFlight = useCancelFlight();
  const reveal = useReveal();
  // The corner badge: where the icon from Play home lands, and where a picked
  // league's or club's ball is kicked to.
  const badgeEl = useRef(null);
  const badgeRef = (land) => (element) => {
    badgeEl.current = element;
    land(element);
  };

  useEffect(() => {
    let ignore = false; // true if the page goes away before the reply arrives
    loadCategories()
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

  // tag: the league's flag or the club's code tag. It curls up into a ball in
  // its colours and is kicked into the corner, like Quick play's ball; the quiz
  // opens once the ball has arrived and the quiz exists.
  async function startQuiz(key, leagueId, teamId = null, tag = null, colours = null) {
    setStartingKey(key);
    setError(null);
    const arrived = new Promise((resolve) =>
      launch("corner-ball", tag, { via: badgeEl.current, ball: colours, onArrive: resolve }),
    );
    try {
      const [started] = await Promise.all([
        api("/quizzes", { method: "POST", json: { league_id: leagueId, team_id: teamId } }),
        arrived,
      ]);
      await reveal(badgeEl.current); // the ball opens the quiz
      openQuiz(navigate, started);
    } catch (err) {
      cancelFlight("corner-ball");
      setError(err.message);
      setStartingKey(null);
    }
  }

  const lists = { leagues, busy: startingKey !== null, startingKey, onStart: startQuiz };

  return (
    <section>
      <PitchHeader
        markings={view === "teams" ? "box" : "centre"}
        logo={
          view === "teams" ? (
            <RingBadge icon="shirt" badgeClass="bg-card text-ink" badgeRef={badgeRef(landTeam)} />
          ) : (
            <RingBadge icon="flag" badgeClass="bg-teal-700 text-white" badgeRef={badgeRef(landLeague)} />
          )
        }
      >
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
            <ScoreBug
              segments={[{ label: view === "teams" ? "Team quiz" : "League quiz" }, { label: "90s · ±1s", tone: "coral" }]}
            />
          </div>
        </div>
        {/* The heading: which list this is. */}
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

      {error && (
        <p role="alert" className="mt-5 rounded-2xl bg-coral-100 p-3 text-sm text-coral-700">
          {error}
        </p>
      )}

      {/* While a quiz starts, the list drifts away as the ball is kicked. */}
      <motion.div
        className="mt-5"
        animate={startingKey ? { opacity: 0, x: -40 } : { opacity: 1, x: 0 }}
        transition={{ duration: 0.25, ease: "easeIn", delay: startingKey ? 0.1 : 0 }}
      >
        {leagues === null && !error && <LoadingCards />}
        {/* mode="wait": the old list animates out before the new one comes in. */}
        <AnimatePresence mode="wait" initial={false}>
          {leagues &&
            (view === "leagues" ? <LeagueList key="leagues" {...lists} /> : <TeamGrid key="teams" {...lists} />)}
        </AnimatePresence>
      </motion.div>

    </section>
  );
}
