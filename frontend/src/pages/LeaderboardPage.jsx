// The leaderboard: each player's best score in a category, with a podium for
// the top three, the rest as a list, and your own position pinned at the bottom.
//
// The category lives in the URL (?league_id=1 or ?team_id=2), not only in
// React state. That way a filtered view can be shared or bookmarked, the Back
// button works, and other pages (like the results) can link straight to it.
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";

import { api } from "../api.js";
import { useAuth } from "../AuthContext.jsx";
import Avatar from "../components/Avatar.jsx";
import ClubBadge from "../components/ClubBadge.jsx";
import CountUp from "../components/CountUp.jsx";
import LevelBadge from "../components/LevelBadge.jsx";
import { Button, Icon, SegmentedToggle } from "../components/ui.jsx";

const VIEWS = [
  { value: "leagues", label: "Leagues" },
  { value: "teams", label: "Teams" },
];

// The URL's search params <-> the chosen category: { kind: "all" | "league" | "team", id }.
function categoryFromParams(params) {
  if (params.get("team_id")) return { kind: "team", id: Number(params.get("team_id")) };
  if (params.get("league_id")) return { kind: "league", id: Number(params.get("league_id")) };
  return { kind: "all", id: null };
}

function paramsFromCategory({ kind, id }) {
  if (kind === "team") return { team_id: String(id) };
  if (kind === "league") return { league_id: String(id) };
  return {};
}

const list = { hidden: {}, shown: { transition: { staggerChildren: 0.05 } } };
const rise = {
  hidden: { opacity: 0, y: 12 },
  shown: { opacity: 1, y: 0, transition: { duration: 0.35, ease: [0.2, 0.8, 0.2, 1] } },
};

// ---- Category chips -------------------------------------------------------------
// A sideways-scrolling row. The teal highlight slides to the chosen chip (layoutId).
function Chip({ selected, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className="press relative flex shrink-0 items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-medium shadow-[0_2px_8px_rgb(29_77_82/0.06)]"
    >
      {selected && (
        <motion.span
          layoutId="board-chip"
          className="absolute inset-0 rounded-full bg-teal-700"
          transition={{ type: "spring", stiffness: 500, damping: 35 }}
        />
      )}
      <span className={`relative flex items-center gap-2 transition-colors ${selected ? "text-white" : "text-ink"}`}>
        {children}
      </span>
    </button>
  );
}

// ---- The podium -------------------------------------------------------------------
// Second, first, third from left to right. Each column grows up from the floor
// (scaleY from 0, anchored at the bottom), first place tallest, with a crown.
const PODIUM = {
  1: { height: 112, block: "bg-teal-700 text-white", delay: 0.25 },
  2: { height: 84, block: "bg-teal-600 text-white", delay: 0.1 },
  3: { height: 64, block: "bg-coral-500 text-white", delay: 0.4 },
};

function PodiumPlace({ entry, isMe, rowRef }) {
  const place = PODIUM[entry.rank];
  return (
    <div ref={isMe ? rowRef : undefined} className="flex flex-1 flex-col items-center">
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: place.delay + 0.3 }}
        className="relative flex flex-col items-center"
      >
        {entry.rank === 1 && (
          <motion.span
            initial={{ scale: 0, rotate: -30 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: "spring", stiffness: 400, damping: 10, delay: 0.8 }}
            className="mb-1 text-coral-500"
          >
            <Icon name="crown" className="h-7 w-7" />
          </motion.span>
        )}
        <Avatar
          username={entry.username}
          size={entry.rank === 1 ? 60 : 48}
          className={isMe ? "ring-3 ring-coral-500 ring-offset-2 ring-offset-cream" : ""}
        />
        <span className="mt-1.5 max-w-24 truncate text-sm font-medium">{entry.username}</span>
        <span className="font-serif text-xl leading-tight text-teal-700">
          <CountUp value={entry.score} from={0} duration={1} />
        </span>
      </motion.div>
      <motion.div
        initial={{ scaleY: 0 }}
        animate={{ scaleY: 1 }}
        transition={{ duration: 0.6, ease: [0.2, 0.8, 0.2, 1], delay: place.delay }}
        style={{ height: place.height, originY: 1 }}
        className={`mt-2 flex w-full items-start justify-center rounded-t-2xl pt-2 font-serif text-2xl ${place.block}`}
      >
        {entry.rank}
      </motion.div>
    </div>
  );
}

function Podium({ entries, myName, myRowRef }) {
  const byRank = Object.fromEntries(entries.map((entry) => [entry.rank, entry]));
  return (
    <div className="flex items-end gap-2.5 px-2" aria-label="Top three">
      {[2, 1, 3].map((rank) =>
        byRank[rank] ? (
          <PodiumPlace key={rank} entry={byRank[rank]} isMe={byRank[rank].username === myName} rowRef={myRowRef} />
        ) : (
          <div key={rank} className="flex-1" />
        ),
      )}
    </div>
  );
}

// ---- One row of the list (and the pinned "you" row) -----------------------------------
function Row({ entry, highlight = false }) {
  return (
    <div
      className={`flex items-center gap-3 rounded-2xl px-4 py-3 ${
        highlight ? "bg-coral-100 ring-1 ring-coral-400" : "bg-white shadow-[0_2px_10px_rgb(29_77_82/0.05)]"
      }`}
    >
      <span className="w-6 text-center text-sm font-semibold text-muted tabular-nums">{entry.rank}</span>
      <Avatar username={entry.username} size={36} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">
          {entry.username}
          {highlight && <span className="ml-1.5 text-xs font-normal text-coral-700">(you)</span>}
        </span>
      </span>
      <LevelBadge level={entry.highest_level} />
      <span className="w-10 text-right font-serif text-xl text-teal-700">{entry.score}</span>
    </div>
  );
}

export default function LeaderboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const category = categoryFromParams(searchParams);
  const view = category.kind === "team" ? "teams" : "leagues";

  const [leagues, setLeagues] = useState([]);
  const [entries, setEntries] = useState(null); // null = loading
  const [me, setMe] = useState(null); // your own row, if you've played this category
  const [error, setError] = useState(null);
  const myRowRef = useRef(null); // your own row in the list or on the podium, if it's there
  const [myRowOnScreen, setMyRowOnScreen] = useState(false);

  // The categories, for the chips. Loaded once.
  useEffect(() => {
    let ignore = false;
    api("/categories")
      .then((data) => {
        if (!ignore) setLeagues(data);
      })
      .catch(() => {}); // the "All" board still works without them
    return () => {
      ignore = true;
    };
  }, []);

  // The scores, and your own position. Re-loaded whenever the category (the URL) changes.
  const query = new URLSearchParams({ limit: "20", ...paramsFromCategory(category) }).toString();
  useEffect(() => {
    let ignore = false;
    setEntries(null);
    setMe(null);
    setError(null);
    api(`/leaderboard?${query}`)
      .then((data) => {
        if (!ignore) setEntries(data);
      })
      .catch((err) => {
        if (!ignore) setError(err.message);
      });
    if (user) {
      api(`/leaderboard/me?${query}`)
        .then((data) => {
          if (!ignore) setMe(data); // null if you haven't played this category
        })
        .catch(() => {}); // the board is still useful without your row
    }
    return () => {
      ignore = true;
    };
  }, [query, user]);

  // Is your own row on screen right now? An IntersectionObserver tells us
  // whenever an element comes into or goes out of view, without checking on
  // every scroll. The negative bottom margin leaves out the strip behind the
  // tab bar and the pinned row. While your real row is visible, the pinned
  // copy hides, so you never see yourself twice.
  useEffect(() => {
    setMyRowOnScreen(false);
    const row = myRowRef.current;
    if (!row) return;
    const observer = new IntersectionObserver(([change]) => setMyRowOnScreen(change.isIntersecting), {
      rootMargin: "0px 0px -160px 0px",
    });
    observer.observe(row);
    return () => observer.disconnect();
  }, [entries]);

  function choose(next) {
    setSearchParams(paramsFromCategory(next));
  }

  const playableTeams = leagues.flatMap((league) => league.teams.filter((team) => team.playable));

  function changeView(next) {
    if (next === "teams") {
      if (playableTeams.length > 0) choose({ kind: "team", id: playableTeams[0].id });
    } else {
      choose({ kind: "all", id: null });
    }
  }

  const isSelected = (kind, id) => category.kind === kind && category.id === id;
  const topThree = entries?.slice(0, 3) ?? [];
  const rest = entries?.slice(3) ?? [];
  const myName = user?.username;

  return (
    // Extra room at the bottom when your row is pinned above the tab bar.
    <section className={me ? "pb-16" : undefined}>
      <motion.header initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
        <h1 className="font-serif text-[34px] leading-tight">Leaderboard</h1>
        <p className="mt-1 text-sm text-muted">Each player's best score.</p>
      </motion.header>

      <div className="mt-5">
        <SegmentedToggle id="board-view" options={VIEWS} value={view} onChange={changeView} />
      </div>

      {/* -mx-5 px-5: the chip row runs to the screen's edges, so it's clear it scrolls. */}
      <div className="no-scrollbar -mx-5 mt-4 flex gap-2 overflow-x-auto px-5 pb-1">
        {view === "leagues" ? (
          <>
            <Chip selected={category.kind === "all"} onClick={() => choose({ kind: "all", id: null })}>
              All
            </Chip>
            {leagues
              .filter((league) => league.playable)
              .map((league) => (
                <Chip
                  key={league.id}
                  selected={isSelected("league", league.id)}
                  onClick={() => choose({ kind: "league", id: league.id })}
                >
                  {league.name}
                </Chip>
              ))}
          </>
        ) : (
          playableTeams.map((team) => (
            <Chip key={team.id} selected={isSelected("team", team.id)} onClick={() => choose({ kind: "team", id: team.id })}>
              <ClubBadge team={team} size={22} />
              {team.name}
            </Chip>
          ))
        )}
      </div>

      {error && (
        <p role="alert" className="mt-6 rounded-2xl bg-coral-100 p-3 text-sm text-coral-700">
          {error}
        </p>
      )}

      {!error && entries === null && (
        <div className="mt-8 animate-pulse space-y-3" aria-label="Loading scores">
          <div className="mx-auto h-40 rounded-3xl bg-sand/50" />
          <div className="h-14 rounded-2xl bg-sand/50" />
          <div className="h-14 rounded-2xl bg-sand/50" />
        </div>
      )}

      {entries?.length === 0 && (
        <div className="mt-8 rounded-3xl bg-white p-6 text-center shadow-sm">
          <p className="font-serif text-2xl">No scores yet</p>
          <p className="mt-1 text-sm text-muted">Be the first on this board.</p>
          <Button onClick={() => navigate("/play")} className="mt-5">
            Play now
          </Button>
        </div>
      )}

      {/* A new key per category replays the podium and list animations when it changes. */}
      {entries?.length > 0 && (
        <div key={query} className="mt-8">
          <Podium entries={topThree} myName={myName} myRowRef={myRowRef} />
          {rest.length > 0 && (
            <motion.ol variants={list} initial="hidden" animate="shown" className="mt-5 space-y-2.5">
              {rest.map((entry) => (
                <motion.li key={entry.rank} variants={rise} ref={entry.username === myName ? myRowRef : undefined}>
                  <Row entry={entry} highlight={entry.username === myName} />
                </motion.li>
              ))}
            </motion.ol>
          )}
        </div>
      )}

      {/* Your position, pinned just above the tab bar, unless your real row is on screen. */}
      <AnimatePresence>
        {me && !myRowOnScreen && (
          <motion.div
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ type: "spring", stiffness: 380, damping: 32 }}
            className="fixed inset-x-0 bottom-20 z-30 px-5"
            aria-label="Your position"
          >
            <div className="mx-auto max-w-md shadow-[0_8px_24px_rgb(29_77_82/0.15)]">
              <Row entry={me} highlight />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
