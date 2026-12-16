// The leaderboard: each player's best score in a category. The top three
// stand on the pitch as shirts with their place on the back; everyone else
// is on a team sheet below, and your own position is pinned at the bottom.
//
// Filters: a tab per league (ALL, ENG, ESP…), then that league's clubs as
// code tags. The choice lives in the URL (?league_id=1 or ?team_id=2), not
// only in React state, so a view can be shared or bookmarked, the Back
// button works, and other pages (like the results) can link straight to it.
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";

import { api } from "../api.js";
import { useAuth } from "../AuthContext.jsx";
import CodeTag from "../components/CodeTag.jsx";
import CountUp from "../components/CountUp.jsx";
import LevelPill from "../components/LevelPill.jsx";
import PitchHeader from "../components/PitchHeader.jsx";
import ScoreBug from "../components/ScoreBug.jsx";
import Shirt from "../components/Shirt.jsx";
import { Button } from "../components/ui.jsx";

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

// ---- The top three: shirts on the pitch -------------------------------------------
// Second, first, third from left to right. Each shirt drops in with a bounce,
// first place biggest and in coral.
const PLACES = {
  1: { size: 76, colour: "#D9826F", trim: "#FFFFFF", delay: 0.2 },
  2: { size: 58, colour: "#FBF7F3", trim: "#1D4D52", delay: 0.05 },
  3: { size: 58, colour: "#163B3F", trim: "#FBF7F3", delay: 0.35 },
};

function TopThree({ entries, myName, myRowRef, showCategory = false }) {
  const byRank = Object.fromEntries(entries.map((entry) => [entry.rank, entry]));
  return (
    <ol className="mt-5 flex items-end justify-center gap-5" aria-label="Top three">
      {[2, 1, 3].map((rank) => {
        const entry = byRank[rank];
        if (!entry) return <li key={rank} className="w-20" />;
        const place = PLACES[rank];
        const isMe = entry.username === myName;
        return (
          <motion.li
            key={rank}
            ref={isMe ? myRowRef : undefined}
            initial={{ opacity: 0, y: -24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 380, damping: 16, delay: place.delay }}
            className="flex w-20 flex-col items-center text-center"
          >
            <Shirt number={rank} colour={place.colour} trim={place.trim} size={place.size} />
            <span
              className={`mt-1.5 max-w-full truncate rounded-full px-2 py-0.5 font-label text-[11px] tracking-wide uppercase ${
                isMe ? "bg-coral-500" : ""
              }`}
            >
              {entry.username}
            </span>
            <span className={`font-score leading-none tracking-wide ${rank === 1 ? "text-[30px]" : "text-[24px]"}`}>
              <CountUp value={entry.score} from={0} duration={1} />
            </span>
            <div className="mt-1 flex items-center gap-1">
              {showCategory && <CategoryTag entry={entry} />}
              <LevelPill level={entry.highest_level} />
            </div>
          </motion.li>
        );
      })}
    </ol>
  );
}

// Where a score was won (a club or a league), as a small tag. Only on the "All"
// view: on a league or club view every row would carry the same tag.
function CategoryTag({ entry, className = "" }) {
  return (
    <span className={`inline-flex ${className}`} title={entry.category}>
      <CodeTag size="sm" code={entry.code} colour={entry.colour} trim={entry.secondary_colour} />
      <span className="sr-only">{entry.category}</span>
    </span>
  );
}

// ---- One row of the table: a white card (your own row in teal) ---------------------------
function Row({ entry, highlight = false, showCategory = false }) {
  return (
    <div
      className={`flex items-center gap-3 rounded-2xl border px-3.5 py-2 ${
        highlight ? "border-teal-700 bg-teal-700 text-white" : "border-sand bg-white"
      }`}
    >
      <RowContent entry={entry} you={highlight} showCategory={showCategory} />
    </div>
  );
}

// What a row shows, kept short: rank, name with the level reached in small text
// under it, where the score was won (on the "All" view) and the score.
function RowContent({ entry, you = false, showCategory = false }) {
  return (
    <>
      <span className={`w-6 text-center font-score text-lg leading-none ${you ? "" : "text-muted"}`}>{entry.rank}</span>
      <span className="min-w-0 flex-1 font-label tracking-wide uppercase">
        <span className="block truncate text-sm">
          {entry.username}
          {you && <span className="ml-1.5 text-[11px] text-teal-100/70">You</span>}
        </span>
        <span className={`block text-[9px] tracking-[0.12em] ${you ? "text-teal-100/70" : "text-muted"}`}>
          <span className="sr-only">Highest level: </span>
          {entry.highest_level}
        </span>
      </span>
      {showCategory && <CategoryTag entry={entry} />}
      <span className="w-8 text-end font-score text-xl leading-none tracking-wide">{entry.score}</span>
    </>
  );
}

// ---- Filters -------------------------------------------------------------------------
// A tab per league. The coral underline slides to the chosen tab (layoutId).
function LeagueTabs({ leagues, activeLeagueId, onChoose }) {
  const tabs = [{ id: null, code: "All", label: "All leagues" }, ...leagues.map((l) => ({ id: l.id, code: l.short_name, label: l.name }))];
  return (
    <div role="tablist" className="-mx-5 flex gap-1 border-b border-sand px-4">
      {tabs.map((tab) => {
        const selected = tab.id === activeLeagueId;
        return (
          <button
            key={tab.code}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-label={tab.label}
            onClick={() => onChoose(tab.id)}
            className={`press relative px-2.5 pt-3 pb-2.5 font-label text-[13px] tracking-[0.14em] uppercase transition-colors ${
              selected ? "text-teal-700" : "text-muted"
            }`}
          >
            {tab.code}
            {selected && (
              <motion.span
                layoutId="league-tab"
                className="absolute inset-x-1 -bottom-px h-0.5 rounded-full bg-coral-500"
                transition={{ type: "spring", stiffness: 500, damping: 35 }}
              />
            )}
          </button>
        );
      })}
    </div>
  );
}

// That league's clubs, as code tags. "All" means the whole league.
function ClubTags({ league, activeTeamId, onChoose }) {
  const tagButton = (key, selected, label, onClick, tag) => (
    <motion.button
      key={key}
      type="button"
      aria-pressed={selected}
      aria-label={label}
      onClick={onClick}
      whileTap={{ scale: 0.9 }}
      className={`shrink-0 rounded-[10px] p-0.5 transition-[box-shadow,opacity] ${
        selected ? "opacity-100 ring-2 ring-coral-500" : "opacity-60 hover:opacity-90"
      }`}
    >
      {tag}
    </motion.button>
  );
  return (
    <motion.div
      key={league.id}
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 pt-3 pb-1"
    >
      {tagButton(
        "all",
        activeTeamId === null,
        `All of ${league.name}`,
        () => onChoose(null),
        <CodeTag code="All" colour={league.colour} trim={league.secondary_colour} />,
      )}
      {league.teams
        .filter((team) => team.playable)
        .map((team) =>
          tagButton(
            team.id,
            team.id === activeTeamId,
            team.name,
            () => onChoose(team.id),
            <CodeTag code={team.short_name} colour={team.colour} trim={team.secondary_colour} />,
          ),
        )}
    </motion.div>
  );
}

export default function LeaderboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const category = categoryFromParams(searchParams);

  const [leagues, setLeagues] = useState([]);
  const [entries, setEntries] = useState(null); // null = loading
  const [me, setMe] = useState(null); // your own row, if you've played this category
  const [error, setError] = useState(null);
  const myRowRef = useRef(null); // your own row in the list or on the pitch, if it's there
  const [myRowOnScreen, setMyRowOnScreen] = useState(false);

  // The categories, for the tabs and tags. Loaded once.
  useEffect(() => {
    let ignore = false;
    api("/categories")
      .then((data) => {
        if (!ignore) setLeagues(data.filter((league) => league.playable));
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

  // Which league tab and club tag are lit. A club's league comes from the category list.
  const teamLeague = category.kind === "team" ? leagues.find((l) => l.teams.some((t) => t.id === category.id)) : null;
  const activeLeague = category.kind === "league" ? leagues.find((l) => l.id === category.id) : teamLeague;
  const activeTeam = category.kind === "team" ? teamLeague?.teams.find((t) => t.id === category.id) : null;
  const boardName = activeTeam?.name ?? activeLeague?.name ?? "All leagues";

  function choose(next) {
    setSearchParams(paramsFromCategory(next));
  }

  const topThree = entries?.slice(0, 3) ?? [];
  const rest = entries?.slice(3) ?? [];
  const myName = user?.username;

  return (
    // Extra room at the bottom when your row is pinned above the tab bar.
    <section className={me ? "pb-16" : undefined}>
      <PitchHeader markings="centre" className="min-h-60 pb-5">
        <ScoreBug segments={[{ label: "Table" }, { label: boardName, tone: "coral" }]} />
        {/* A new key per category replays the shirts' entrance when it changes. */}
        {entries?.length > 0 && <TopThree key={query} entries={topThree} myName={myName} myRowRef={myRowRef} showCategory={category.kind === "all"} />}
        {entries === null && !error && (
          <div className="mt-6 flex justify-center gap-5" aria-label="Loading scores">
            {[56, 72, 56].map((size, i) => (
              <div key={i} className="animate-pulse rounded-xl bg-white/10" style={{ width: size, height: size }} />
            ))}
          </div>
        )}
        {entries?.length === 0 && (
          <div className="mt-6 text-center">
            <p className="font-score text-[34px] leading-none tracking-wide">No scores yet</p>
            <p className="mt-1 text-sm text-white/70">Be the first on this board.</p>
          </div>
        )}
      </PitchHeader>

      <LeagueTabs
        leagues={leagues}
        activeLeagueId={activeLeague?.id ?? null}
        onChoose={(id) => choose(id === null ? { kind: "all", id: null } : { kind: "league", id })}
      />
      {activeLeague && (
        <ClubTags
          league={activeLeague}
          activeTeamId={activeTeam?.id ?? null}
          onChoose={(teamId) =>
            choose(teamId === null ? { kind: "league", id: activeLeague.id } : { kind: "team", id: teamId })
          }
        />
      )}

      {error && (
        <p role="alert" className="mt-5 rounded-2xl bg-coral-100 p-3 text-sm text-coral-700">
          {error}
        </p>
      )}

      {entries?.length === 0 && (
        <Button onClick={() => navigate("/play")} className="mt-6">
          Play now
        </Button>
      )}

      {rest.length > 0 && (
        <motion.ol
          key={query}
          variants={list}
          initial="hidden"
          animate="shown"
          className="mt-4 space-y-2"
        >
          {rest.map((entry) => (
            <motion.li key={entry.rank} variants={rise} ref={entry.username === myName ? myRowRef : undefined}>
              <Row entry={entry} highlight={entry.username === myName} showCategory={category.kind === "all"} />
            </motion.li>
          ))}
        </motion.ol>
      )}

      {/* Your position, pinned just above the tab bar, unless your real row is on screen. */}
      <AnimatePresence>
        {me && !myRowOnScreen && (
          <motion.div
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ type: "spring", stiffness: 380, damping: 32 }}
            className="fixed inset-x-0 bottom-[68px] z-30 px-5"
            aria-label="Your position"
          >
            <div className="mx-auto flex max-w-md items-center gap-3 rounded-2xl bg-teal-700 px-4 py-2.5 text-white shadow-[0_8px_24px_rgb(16_44_47/0.3)]">
              <RowContent entry={me} you showCategory={category.kind === "all"} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
