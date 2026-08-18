"use client";

import { useEffect, useMemo, useState } from "react";
import MobileAppControls from "./MobileAppControls";

type Team = { id: number; name: string; division: 1 | 2; leaguePoints: number; played: number };
type Entry = Team & { scores: (number | null)[]; joker: boolean; adjustment: number; awardedPoints?: number };
type CompetitionEntry = {
  teamId: number;
  team: string;
  division: 1 | 2;
  scores: (number | null)[];
  adjustedPoints: number | null;
  cumulativePoints: number;
};
type Competition = {
  week: number;
  scheduleIndex: number;
  name: string;
  date: string;
  status: string;
  entries: CompetitionEntry[];
};
type TeeName = "White" | "Yellow" | "Blue" | "Red";
type CalculatorFormat = "individual" | "twoScramble" | "fourScramble" | "fourball" | "progressiveBowmaker" | "greensomes" | "americanGreensomes" | "shambles" | "foursomes";
type HandicapPlayer = { name: string; handicapIndex: string; tee: TeeName };

const teeData: Record<TeeName, { par: number; rating: number; slope: number }> = {
  White: { par: 70, rating: 69.5, slope: 123 },
  Yellow: { par: 70, rating: 68.0, slope: 120 },
  Blue: { par: 70, rating: 67.0, slope: 120 },
  Red: { par: 72, rating: 72.2, slope: 128 },
};
const calculatorFormats: Record<CalculatorFormat, { label: string; players: number; allowance: string; note: string }> = {
  individual: { label: "Individual Stableford", players: 1, allowance: "95%", note: "The Course Handicap is rounded to a whole number before the 95% allowance is applied." },
  twoScramble: { label: "2 Ball Texas Scramble", players: 2, allowance: "35% + 15%", note: "Course Handicaps are rounded to whole numbers, then 35% of the lower plus 15% of the higher is applied." },
  fourScramble: { label: "Texas Scramble (4 players)", players: 4, allowance: "25% / 20% / 15% / 10%", note: "Rounded Course Handicaps are ordered lowest to highest. The final team handicap is rounded to the nearest 0.1." },
  fourball: { label: "4 Ball Better Ball", players: 4, allowance: "85% each", note: "Each Course Handicap is rounded to a whole number before the 85% allowance is applied." },
  progressiveBowmaker: { label: "Progressive Bowmaker", players: 4, allowance: "85% each", note: "Each Course Handicap is rounded to a whole number before the 85% allowance is applied. The required number of counting Stableford scores increases as set by the competition rules." },
  greensomes: { label: "Greensomes", players: 2, allowance: "60% + 40%", note: "Course Handicaps are rounded to whole numbers, then 60% of the lower plus 40% of the higher is applied." },
  americanGreensomes: { label: "American Greensomes", players: 2, allowance: "60% + 40%", note: "Uses the Greensomes allowance after rounding each Course Handicap to the nearest whole number." },
  shambles: { label: "Shambles", players: 4, allowance: "85% each", note: "Each Course Handicap is rounded to a whole number before the suggested 85% league allowance is applied after the selected drive." },
  foursomes: { label: "Foursomes", players: 2, allowance: "50% combined", note: "Each Course Handicap is rounded to a whole number before taking 50% of the partners’ combined handicaps." },
};

function calculatorFormatForCompetition(name: string): CalculatorFormat {
  const normalized = name.toLowerCase();
  if (normalized.includes("progressive bowmaker")) return "progressiveBowmaker";
  if (normalized.includes("2 ball texas scramble")) return "twoScramble";
  if (normalized.includes("texas scramble")) return "fourScramble";
  if (normalized.includes("better ball")) return "fourball";
  if (normalized.includes("american greensomes")) return "americanGreensomes";
  if (normalized.includes("greensomes")) return "greensomes";
  if (normalized.includes("shambles")) return "shambles";
  if (normalized.includes("foursomes")) return "foursomes";
  return "individual";
}
const teams: Team[] = [
  { id: 1, name: "Sexeys", division: 1, leaguePoints: 122.5, played: 14 },
  { id: 2, name: "SOS", division: 1, leaguePoints: 105, played: 14 },
  { id: 3, name: "Cheddar", division: 1, leaguePoints: 102, played: 14 },
  { id: 4, name: "Woodburys", division: 1, leaguePoints: 97.5, played: 14 },
  { id: 5, name: "Chapel", division: 1, leaguePoints: 96.5, played: 14 },
  { id: 6, name: "New Inn", division: 1, leaguePoints: 90, played: 14 },
  { id: 7, name: "Stoughton", division: 2, leaguePoints: 100, played: 14 },
  { id: 8, name: "Post & Wicket", division: 2, leaguePoints: 99, played: 14 },
  { id: 9, name: "Latcham", division: 2, leaguePoints: 92.5, played: 14 },
  { id: 10, name: "Levellers", division: 2, leaguePoints: 90.5, played: 14 },
  { id: 11, name: "Wedmore Amigos", division: 2, leaguePoints: 83.5, played: 14 },
  { id: 12, name: "Wedmore B", division: 2, leaguePoints: 72, played: 14 },
];

const seed = teams.map((team) => ({ ...team, scores: [null, null, null, null, null], joker: false, adjustment: 0 }));
const prizeByPlace = [25, 15, 10, 0, 0, 0];
const seasonWeekCount = 18;

type ScoredEntry = { scores: (number | null)[] };

function total(entry: ScoredEntry) { return entry.scores.reduce<number>((sum, value) => sum + (value ?? 0), 0); }

function prizeForEntry(entry: ScoredEntry, rankedEntries: ScoredEntry[]) {
  const tiedPlaces = rankedEntries
    .map((candidate, index) => ({ candidate, index }))
    .filter(({ candidate }) => total(candidate) === total(entry));
  const sharedPrize = tiedPlaces.reduce((sum, { index }) => sum + (prizeByPlace[index] ?? 0), 0);
  return sharedPrize / tiedPlaces.length;
}

function isLowestScoreEvent(competitionName: string) {
  const normalizedName = competitionName.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  return normalizedName.includes("texas scramble") && !normalizedName.includes("2 ball texas scramble");
}

function formatPrizeDate(date: string) {
  const parsed = new Date(`${date.replace(/^2025-/, "2026-")}T12:00:00`);
  return Number.isNaN(parsed.getTime()) ? date : new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" }).format(parsed);
}

function upcomingEventDetails(event: Competition) {
  if (event.week === 16) return { name: "American Greensomes", format: "Pairs alternate shot", rules: "Both players tee off, then each plays their partner’s ball for the second shot. Choose one ball and play alternate shots until it is holed." };
  if (event.week === 17) return { name: "Shambles (3 Drives Each)", format: "Team best-drive format", rules: "Everyone tees off and the team selects the best drive. Each player then completes the hole with their own ball. Every player must contribute at least three drives." };
  if (event.week === 18) return { name: "Foursomes", format: "Pairs alternate shot", rules: "Each pair shares one ball and takes alternate shots. Partners also alternate who tees off from hole to hole." };
  return { name: event.name, format: "Individual Stableford", rules: "Players score Stableford points against their handicap. The highest team total, using the scores required on the competition card, wins." };
}

export default function GolfLeagueApp() {
  const [view, setView] = useState<"week" | "table" | "money" | "upcoming" | "calculator">("week");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [entries, setEntries] = useState<Entry[]>(seed);
  const [competition, setCompetition] = useState("Individual Stableford");
  const [competitionDate, setCompetitionDate] = useState("2026-07-27");
  const [currentWeek, setCurrentWeek] = useState(15);
  const [competitions, setCompetitions] = useState<Competition[]>([]);
  const [upcomingCompetitions, setUpcomingCompetitions] = useState<Competition[]>([]);
  const [selectedScheduleIndex, setSelectedScheduleIndex] = useState<number | null>(null);
  const [selectedMoneyTeam, setSelectedMoneyTeam] = useState<string | null>(null);
  const [showZeroPrizeTeams, setShowZeroPrizeTeams] = useState<string[]>([]);
  const [calculatorFormat, setCalculatorFormat] = useState<CalculatorFormat>("individual");
  const [handicapPlayers, setHandicapPlayers] = useState<HandicapPlayer[]>([
    { name: "Player 1", handicapIndex: "", tee: "Yellow" },
    { name: "Player 2", handicapIndex: "", tee: "Yellow" },
    { name: "Player 3", handicapIndex: "", tee: "Yellow" },
    { name: "Player 4", handicapIndex: "", tee: "Yellow" },
  ]);

  useEffect(() => {
    fetch("/api/league-state").then((response) => response.ok ? response.json() : null).then((result) => {
      if (Array.isArray(result?.state?.entries)) setEntries(result.state.entries);
      if (typeof result?.state?.competition === "string") setCompetition(result.state.competition);
      if (typeof result?.state?.date === "string") setCompetitionDate(result.state.date);
      if (typeof result?.state?.currentWeek === "number") setCurrentWeek(result.state.currentWeek);
      if (Array.isArray(result?.state?.competitions)) {
        const published = result.state.competitions.filter((item: Competition) => item.status === "published");
        const latestWeek = typeof result?.state?.currentWeek === "number" ? result.state.currentWeek : 0;
        const upcoming = result.state.competitions.filter((item: Competition) => item.status === "scheduled" && item.week > latestWeek && !(item.week === 20 && item.name === "Individual Stableford")).sort((a: Competition, b: Competition) => a.week - b.week);
        setUpcomingCompetitions(upcoming);
        if (upcoming[0]) setCalculatorFormat(calculatorFormatForCompetition(upcomingEventDetails(upcoming[0]).name));
        setCompetitions(published);
        const latest = published.at(-1);
        if (latest) setSelectedScheduleIndex(latest.scheduleIndex);
      }
    }).catch(() => undefined);
  }, []);
  const selectedCompetition = competitions.find((item) => item.scheduleIndex === selectedScheduleIndex);
  const selectedPosition = competitions.findIndex((item) => item.scheduleIndex === selectedScheduleIndex);
  const latestCompetition = competitions.at(-1);
  const isCurrentWeek = !selectedCompetition || selectedCompetition.scheduleIndex === latestCompetition?.scheduleIndex;
  const displayedEntries = useMemo(() => {
    if (!selectedCompetition) return entries;
    if (isCurrentWeek) {
      return entries.map((entry) => {
        const weeklyResult = selectedCompetition.entries.find((item) => item.teamId === entry.id);
        return { ...entry, awardedPoints: weeklyResult?.adjustedPoints ?? undefined };
      });
    }
    return selectedCompetition.entries.map((entry) => ({
      id: entry.teamId,
      name: entry.team,
      division: entry.division,
      leaguePoints: entry.cumulativePoints,
      played: selectedCompetition.week,
      scores: entry.scores,
      joker: false,
      adjustment: 0,
      awardedPoints: entry.adjustedPoints ?? undefined,
    }));
  }, [entries, isCurrentWeek, selectedCompetition]);
  const displayedCompetition = selectedCompetition?.name ?? competition;
  const visibleScoreIndexes = [0, 1, 2, 3, 4].filter((index) => displayedEntries.some((entry) => typeof entry.scores[index] === "number" && entry.scores[index] !== 0));
  const isTexasScrambleEvent = displayedCompetition.toLowerCase().includes("texas scramble");
  let visibleScoreNumber = 0;
  const visibleScoreColumns = visibleScoreIndexes.map((index) => {
    const isHandicap = isTexasScrambleEvent && displayedEntries.some((entry) => typeof entry.scores[index] === "number" && (entry.scores[index] as number) < 0);
    return { index, label: isHandicap ? "Handicap" : `Score ${++visibleScoreNumber}` };
  });
  const lowestScoreWins = isLowestScoreEvent(displayedCompetition);
  const weeklyDivisions = useMemo(() => ([1, 2] as const).map((div) => {
    const ranked = displayedEntries
      .filter((entry) => entry.division === div)
      .slice()
      .sort((a, b) => lowestScoreWins ? total(a) - total(b) : total(b) - total(a));
    return {
      division: div,
      ranked,
      calculated: ranked.map((entry, index) => ({
        ...entry,
        place: index + 1,
        weeklyPoints: entry.awardedPoints ?? ((index + 1) * (entry.joker ? 2 : 1)) + entry.adjustment,
        prize: prizeForEntry(entry, ranked),
      })),
    };
  }), [displayedEntries, lowestScoreWins]);
  const standings = useMemo(
    () => ([1, 2] as const).map((div) => ({
      division: div,
      teams: displayedEntries
        .filter((entry) => entry.division === div)
        .slice()
        .sort((a, b) => b.leaguePoints - a.leaguePoints),
    })),
    [displayedEntries],
  );
  const previousPositions = useMemo(() => {
    const positions = new Map<number, number>();
    const previousCompetition = competitions[selectedPosition - 1];
    if (!previousCompetition) return positions;
    ([1, 2] as const).forEach((div) => {
      previousCompetition.entries
        .filter((entry) => entry.division === div)
        .slice()
        .sort((a, b) => b.cumulativePoints - a.cumulativePoints)
        .forEach((entry, index) => positions.set(entry.teamId, index + 1));
    });
    return positions;
  }, [competitions, selectedPosition]);
  const prizeLedger = useMemo(() => {
    const totalsByTeam = new Map<string, number>();
    const awardsByTeam = new Map<string, { week: number; competition: string; date: string; amount: number }[]>();
    competitions.forEach((publishedCompetition) => {
      const competitionLowestWins = isLowestScoreEvent(publishedCompetition.name);
      ([1, 2] as const).forEach((div) => {
        const rankedEntries = publishedCompetition.entries
          .filter((entry) => entry.division === div)
          .slice()
          .sort((a, b) => competitionLowestWins ? total(a) - total(b) : total(b) - total(a));
        rankedEntries.forEach((entry) => {
          const prize = prizeForEntry(entry, rankedEntries);
          totalsByTeam.set(entry.team, (totalsByTeam.get(entry.team) ?? 0) + prize);
          const awards = awardsByTeam.get(entry.team) ?? [];
          awards.push({ week: publishedCompetition.week, competition: publishedCompetition.name, date: publishedCompetition.date, amount: prize });
          awardsByTeam.set(entry.team, awards);
        });
      });
    });
    const teamTotals = Array.from(totalsByTeam, ([name, amount]) => ({ name, amount, awards: awardsByTeam.get(name) ?? [] })).sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name));
    return {
      teamTotals,
      allocated: teamTotals.reduce((sum, team) => sum + team.amount, 0),
      competitionsPaid: competitions.length,
      highestTeamTotal: Math.max(...teamTotals.map((team) => team.amount), 1),
    };
  }, [competitions]);
  const displayedWeek = selectedCompetition?.week ?? currentWeek;
  const displayedDate = (selectedCompetition?.date ?? competitionDate).replace(/^2025-/, "2026-");
  const formattedCompetitionDate = useMemo(() => {
    const parsed = new Date(`${displayedDate}T12:00:00`);
    return Number.isNaN(parsed.getTime())
      ? displayedDate
      : new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(parsed);
  }, [displayedDate]);
  const activeCalculatorFormat = calculatorFormats[calculatorFormat];
  const activeHandicapPlayers = handicapPlayers.slice(0, activeCalculatorFormat.players);
  const handicapCalculations = activeHandicapPlayers.map((player) => {
    const handicapIndex = Number(player.handicapIndex);
    const tee = teeData[player.tee];
    const valid = player.handicapIndex.trim() !== "" && Number.isFinite(handicapIndex);
    const courseHandicap = valid ? handicapIndex * (tee.slope / 113) + tee.rating - tee.par : null;
    const individualAllowance = calculatorFormat === "individual" ? 0.95 : 0.85;
    return { ...player, courseHandicap, playingHandicap: courseHandicap === null ? null : Math.round(Math.round(courseHandicap) * individualAllowance) };
  });
  const completeTeam = handicapCalculations.length === activeCalculatorFormat.players && handicapCalculations.every((player) => player.courseHandicap !== null);
  const orderedHandicapPlayers = completeTeam ? handicapCalculations.slice().sort((a, b) => (a.courseHandicap as number) - (b.courseHandicap as number)) : [];
  const teamWeights = calculatorFormat === "twoScramble" ? [0.35, 0.15]
    : calculatorFormat === "fourScramble" ? [0.25, 0.20, 0.15, 0.10]
    : calculatorFormat === "greensomes" || calculatorFormat === "americanGreensomes" ? [0.60, 0.40]
    : calculatorFormat === "foursomes" ? [0.50, 0.50]
    : [];
  const teamContributions = orderedHandicapPlayers.map((player, index) => ({
    ...player,
    weight: teamWeights[index],
    calculationHandicap: Math.round(player.courseHandicap as number),
    contribution: Math.round(player.courseHandicap as number) * teamWeights[index],
  }));
  const teamPlayingHandicap = completeTeam && teamWeights.length
    ? calculatorFormat === "fourScramble"
      ? Math.round(teamContributions.reduce((sum, player) => sum + player.contribution, 0) * 10) / 10
      : Math.round(teamContributions.reduce((sum, player) => sum + player.contribution, 0))
    : null;

  function changeWeek(offset: number) {
    const next = competitions[selectedPosition + offset];
    if (next) {
      setSelectedScheduleIndex(next.scheduleIndex);
    }
  }

  function changeView(nextView: "week" | "table" | "money" | "upcoming" | "calculator") {
    setView(nextView);
    if (latestCompetition) setSelectedScheduleIndex(latestCompetition.scheduleIndex);
    setMobileMenuOpen(false);
  }

  return (
    <main>
      <header className="topbar">
        <div className="brand"><img className="brandMark" src="/app-icon-sg-v3.png" alt="Wedmore SG logo" /><div><strong>Wedmore Skittlers Golf</strong><small>League · 2026</small></div></div>
        <nav aria-label="Main navigation">
          <button className={view === "week" ? "active" : ""} onClick={() => changeView("week")}>Results</button>
          <button className={view === "table" ? "active" : ""} onClick={() => changeView("table")}>League table</button>
          <button className={view === "money" ? "active" : ""} onClick={() => changeView("money")}>Prize money</button>
          <button className={view === "upcoming" ? "active" : ""} onClick={() => changeView("upcoming")}>Upcoming events</button>
          <button className={view === "calculator" ? "active" : ""} onClick={() => changeView("calculator")}>Handicap calculator</button>
        </nav>
        <MobileAppControls />
        <button
          className="mobileMenuButton"
          type="button"
          aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
          aria-expanded={mobileMenuOpen}
          aria-controls="mobile-navigation"
          onClick={() => setMobileMenuOpen((open) => !open)}
        >
          <span></span><span></span><span></span>
        </button>
        {mobileMenuOpen && <nav id="mobile-navigation" className="mobileNav" aria-label="Mobile navigation">
          <button className={view === "week" ? "active" : ""} onClick={() => changeView("week")}>Results</button>
          <button className={view === "table" ? "active" : ""} onClick={() => changeView("table")}>League table</button>
          <button className={view === "money" ? "active" : ""} onClick={() => changeView("money")}>Prize money</button>
          <button className={view === "upcoming" ? "active" : ""} onClick={() => changeView("upcoming")}>Upcoming events</button>
          <button className={view === "calculator" ? "active" : ""} onClick={() => changeView("calculator")}>Handicap calculator</button>
        </nav>}
      </header>

      {view === "week" && <section className="workspace">
        <div className="pageHeading"><div><div className="weekPicker"><button aria-label="Previous week" disabled={selectedPosition <= 0} onClick={() => changeWeek(-1)}>‹</button><label><span className="srOnly">Choose week</span><select aria-label="Choose week" value={selectedScheduleIndex ?? ""} onChange={(event) => setSelectedScheduleIndex(Number(event.target.value))}>{competitions.map((item) => <option key={item.scheduleIndex} value={item.scheduleIndex}>Week {item.week} of {seasonWeekCount} — {item.name}</option>)}</select></label><button aria-label="Next week" disabled={selectedPosition < 0 || selectedPosition >= competitions.length - 1} onClick={() => changeWeek(1)}>›</button></div><h1>{displayedCompetition}</h1><p>{formattedCompetitionDate} · Published scores from the league database.</p></div></div>
        <div className="weeklyDivisions">
          {weeklyDivisions.map(({ division: div, calculated }) => <section className="divisionSection" key={div} aria-labelledby={`division-${div}-title`}>
            <div className="divisionHeading"><span>Division {div}</span></div>
            <div className="contentGrid">
              <section className="card entryCard">
                <div className="cardHead"><div><h2 id={`division-${div}-title`}>Division {div} team scores</h2><p>Published scores, points and weekly prizes.</p></div></div>
                <div className="scoreHeader" style={{ gridTemplateColumns: `1.6fr repeat(${visibleScoreColumns.length}, .62fr) .65fr` }}><span>Team</span>{visibleScoreColumns.map((column) => <span key={column.index}>{column.label}</span>)}<span>Total</span></div>
                {calculated.map((entry) => <div className="scoreRow" style={{ gridTemplateColumns: `1.6fr repeat(${visibleScoreColumns.length}, .62fr) .65fr` }} key={entry.id}><span className={`mobilePlace p${entry.place}`} aria-label={`${entry.name} finished in position ${entry.place}`}>{entry.place}</span><strong>{entry.name}</strong>{visibleScoreColumns.map((column) => { const score = entry.scores[column.index]; const emptyScore = score === null || score === 0; return <span className={`scoreValue ${emptyScore ? "emptyScore" : ""}`} key={column.index} aria-label={`${entry.name} ${column.label.toLowerCase()}`}>{emptyScore ? "—" : score}</span>; })}<b className="total" aria-label={`${entry.name} total score`}>{total(entry) || "—"}</b><span className="mobileWeeklyAward"><b>{entry.weeklyPoints} points</b><strong>£{entry.prize.toFixed(2)}</strong></span></div>)}
                <div className="hint"><strong>{lowestScoreWins ? "Lowest score wins" : "Highest score wins"}</strong> for {displayedCompetition}.</div>
              </section>
              <aside className="card resultsCard"><div className="cardHead"><div><h2>Division {div} live result</h2><p>Weekly points and prize money</p></div><span className="live">LIVE</span></div>{calculated.map((entry) => <div className="resultRow" key={entry.id}><span className={`place p${entry.place}`}>{entry.place}</span><div><strong>{entry.name}</strong><small>Total {total(entry) || "—"}</small></div><div className="resultAward"><b>{entry.weeklyPoints} points</b><strong>£{entry.prize.toFixed(2)}</strong></div></div>)}<div className="prizeSummary"><span>Division prize fund</span><strong>£50.00</strong></div></aside>
            </div>
          </section>)}
        </div>
      </section>}

      {view === "table" && <section className="workspace">
        <div className="pageHeading">
          <div>
            <div className="weekPicker">
              <button aria-label="Previous table week" disabled={selectedPosition <= 0} onClick={() => changeWeek(-1)}>‹</button>
              <label>
                <span className="srOnly">Choose league table week</span>
                <select aria-label="Choose league table week" value={selectedScheduleIndex ?? ""} onChange={(event) => setSelectedScheduleIndex(Number(event.target.value))}>
                  {competitions.map((item) => <option key={item.scheduleIndex} value={item.scheduleIndex}>Week {item.week} of {seasonWeekCount} — {item.name}</option>)}
                </select>
              </label>
              <button aria-label="Next table week" disabled={selectedPosition < 0 || selectedPosition >= competitions.length - 1} onClick={() => changeWeek(1)}>›</button>
            </div>
            <span className="eyebrow">After {displayedWeek} competitions</span>
            <h1>League table</h1>
            <p>Season totals and positions at the end of the selected week.</p>
          </div>
        </div>
        <div className="tableGrid">
          {standings.map(({ division: div, teams: divisionTeams }) => <section className="card leagueCard" key={div}>
            <div className="cardHead"><div><h2>Division {div}</h2><p>Standings after week {displayedWeek}</p></div></div>
            {divisionTeams.map((team, index) => {
              const previousPosition = previousPositions.get(team.id);
              const movement = previousPosition === undefined ? 0 : previousPosition - (index + 1);
              return <div key={team.id}>
              {div === 1 && index === 4 && <div className="zoneDivider relegationDivider"><span>Relegation places</span><small>Bottom two move to Division 2</small></div>}
              {div === 2 && index === 0 && <div className="zoneDivider promotionDivider"><span>Promotion places</span><small>Top two move to Division 1</small></div>}
              <div className={`standing ${div === 1 && index >= 4 ? "relegationRow" : ""} ${div === 2 && index < 2 ? "promotionRow" : ""}`}>
                <span className={`place p${index + 1}`}>{index + 1}</span>
                <span className="teamStanding"><strong>{team.name}</strong>{movement !== 0 && <small className={movement > 0 ? "moveUp" : "moveDown"} aria-label={`${team.name} moved ${movement > 0 ? "up" : "down"} ${Math.abs(movement)} ${Math.abs(movement) === 1 ? "place" : "places"} this week`}>{movement > 0 ? "↑" : "↓"} {Math.abs(movement)}</small>}</span>
                <span>{team.played} played</span><b>{team.leaguePoints} pts</b>
              </div>
            </div>})}
          </section>)}
        </div>
      </section>}

      {view === "money" && <section className="workspace">
        <div className="pageHeading"><div><span className="eyebrow">Season ledger</span><h1>Prize money</h1><p>Calculated automatically from every published weekly result. Select a team to see its wins.</p></div></div>
        <section className="card moneyCard">
          <div className="moneyHero"><div><small>Allocated so far</small><strong>£{prizeLedger.allocated.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong></div><div><small>Competitions paid</small><strong>{prizeLedger.competitionsPaid}</strong></div><div><small>Weekly fund</small><strong>£100</strong></div></div>
          {prizeLedger.teamTotals.map((team) => {
            const expanded = selectedMoneyTeam === team.name;
            const showZeroWeeks = showZeroPrizeTeams.includes(team.name);
            return <div className="moneyTeam" key={team.name}>
              <div className="moneyRow"><button className="moneyTeamButton" aria-expanded={expanded} onClick={() => setSelectedMoneyTeam(expanded ? null : team.name)}>{team.name}<span aria-hidden="true">{expanded ? "−" : "+"}</span></button><div><i style={{width:`${(team.amount / prizeLedger.highestTeamTotal) * 100}%`}}></i></div><b>£{team.amount.toFixed(2)}</b></div>
              {expanded && <div className="moneyDetails"><div className="moneyDetailsHead"><span className="moneyDetailsTitle">Week and competition<button aria-pressed={showZeroWeeks} onClick={() => setShowZeroPrizeTeams((shownTeams) => showZeroWeeks ? shownTeams.filter((name) => name !== team.name) : [...shownTeams, team.name])}>{showZeroWeeks ? "Hide £0 weeks" : "Show All Weeks"}</button></span><span>Date</span><span>Won</span></div>{team.awards.filter((award) => showZeroWeeks || award.amount > 0).map((award) => <div className={`moneyAward ${award.amount === 0 ? "zeroAward" : ""}`} key={`${award.week}-${award.competition}`}><span><b>Week {award.week}</b><small>{award.competition}</small></span><span>{formatPrizeDate(award.date)}</span><strong>£{award.amount.toFixed(2)}</strong></div>)}<div className="moneyDetailsTotal"><span>{team.awards.filter((award) => award.amount > 0).length} prize weeks from {team.awards.length} competitions</span><strong>Total £{team.amount.toFixed(2)}</strong></div></div>}
            </div>;
          })}
        </section>
      </section>}

      {view === "upcoming" && <section className="workspace">
        <div className="pageHeading"><div><span className="eyebrow">Season schedule</span><h1>Upcoming events</h1><p>What is coming next and a quick reminder of how each format is played.</p></div><span className="historyBadge">{upcomingCompetitions.length} events remaining</span></div>
        <div className="upcomingGrid">
          {upcomingCompetitions.map((event, index) => {
            const details = upcomingEventDetails(event);
            const dateToConfirm = event.week === 20 || event.date.startsWith("2022-");
            return <article className={`card eventCard ${index === 0 ? "nextEvent" : ""}`} key={`${event.week}-${event.name}`}>
              <div className="eventTop"><span className="eventWeek">Week {event.week}</span>{index === 0 && <span className="nextBadge">Next up</span>}</div>
              <div className="eventBody"><div className="eventDate"><strong>{dateToConfirm ? "TBC" : formatPrizeDate(event.date)}</strong><small>{dateToConfirm ? "Date to be confirmed" : "Competition date"}</small></div><div><span className="eventFormat">{details.format}</span><h2>{details.name}</h2><p>{details.rules}</p><div className="eventScoring"><b>Scoring:</b> Highest score wins</div></div></div>
            </article>;
          })}
        </div>
      </section>}

      {view === "calculator" && <section className="workspace calculatorPage">
        <div className="pageHeading"><div><span className="eyebrow">League tools</span><h1>Handicap calculator</h1><p>Calculate Course and Playing Handicaps for the formats used in the Skittlers League.</p></div></div>
        <div className="calculatorGrid">
          <section className="card calculatorCard">
            <div className="cardHead"><div><h2>Competition details</h2><p>Select the format, then enter each player’s Handicap Index and tee.</p></div></div>
            <div className="calculatorForm">
              <label className="formatField"><span>Competition format</span><select value={calculatorFormat} onChange={(event) => setCalculatorFormat(event.target.value as CalculatorFormat)}>{Object.entries(calculatorFormats).map(([key, item]) => <option key={key} value={key}>{item.label}</option>)}</select></label>
              <div className="allowanceNote"><strong>{activeCalculatorFormat.allowance} allowance</strong><span>{activeCalculatorFormat.note}</span></div>
              <div className="playerInputs">
                {activeHandicapPlayers.map((player, index) => <div className="playerInput" key={index}>
                  <div className="playerInputTitle">Player {index + 1}</div>
                  <label><span>Name</span><input value={player.name} onChange={(event) => setHandicapPlayers((players) => players.map((item, itemIndex) => itemIndex === index ? { ...item, name: event.target.value } : item))} /></label>
                  <label><span>Handicap Index</span><input type="number" inputMode="decimal" min="-10" max="54" step="0.1" placeholder="e.g. 18.4" value={player.handicapIndex} onChange={(event) => setHandicapPlayers((players) => players.map((item, itemIndex) => itemIndex === index ? { ...item, handicapIndex: event.target.value } : item))} /></label>
                  <label><span>Tee</span><select value={player.tee} onChange={(event) => setHandicapPlayers((players) => players.map((item, itemIndex) => itemIndex === index ? { ...item, tee: event.target.value as TeeName } : item))}>{Object.keys(teeData).map((tee) => <option key={tee}>{tee}</option>)}</select></label>
                </div>)}
              </div>
            </div>
          </section>
          <aside className="calculatorSide">
            <section className="card resultCard">
              <div className="cardHead"><div><h2>Calculated handicaps</h2><p>Final Playing Handicaps are rounded to a whole number.</p></div></div>
              <div className="handicapResults">
                {handicapCalculations.map((player, index) => {
                  const tee = teeData[player.tee];
                  const individualPercentage = calculatorFormat === "individual" ? 95 : 85;
                  return <div className="handicapResultDetailed" key={index}>
                    <div className="handicapResultSummary"><div><strong>{player.name || `Player ${index + 1}`}</strong><small>{player.tee} tees · Rating {tee.rating.toFixed(1)} · Slope {tee.slope} · Par {tee.par}</small></div><span><small>Course</small><b>{player.courseHandicap === null ? "—" : Math.round(player.courseHandicap)}</b></span>{teamPlayingHandicap === null && <span><small>Playing</small><b>{player.courseHandicap === null ? "—" : player.playingHandicap}</b></span>}</div>
                    {player.courseHandicap !== null && <div className="calculationSteps">
                      <span><b>Course:</b> {Number(player.handicapIndex).toFixed(1)} × ({tee.slope} ÷ 113) + ({tee.rating.toFixed(1)} − {tee.par}) = <strong>{player.courseHandicap.toFixed(2)}</strong> → {Math.round(player.courseHandicap)}</span>
                      {teamPlayingHandicap === null && <span><b>Playing:</b> {Math.round(player.courseHandicap)} × {individualPercentage}% = <strong>{(Math.round(player.courseHandicap) * individualPercentage / 100).toFixed(2)}</strong> → {player.playingHandicap}</span>}
                    </div>}
                  </div>;
                })}
                {teamPlayingHandicap !== null && <div className="teamCalculation"><div className="teamCalculationTitle">Team allowance calculation</div>{teamContributions.map((player, index) => <div className="teamContribution" key={`${player.name}-${index}`}><span>{player.name || `Player ${index + 1}`} <small>({index === 0 ? "lower" : index === teamContributions.length - 1 ? "higher" : `position ${index + 1}`})</small></span><b>{player.calculationHandicap.toFixed(0)} × {Math.round(player.weight * 100)}% = {player.contribution.toFixed(2)}</b></div>)}<div className="teamCalculationSum"><span>{teamContributions.map((player) => player.contribution.toFixed(2)).join(" + ")} = {teamContributions.reduce((sum, player) => sum + player.contribution, 0).toFixed(2)}</span><b>{calculatorFormat === "fourScramble" ? `Rounded to nearest 0.1: ${teamPlayingHandicap.toFixed(1)}` : `Rounded to ${teamPlayingHandicap}`}</b></div></div>}
                {teamPlayingHandicap !== null && <div className="teamHandicap"><span>Team Playing Handicap</span><strong>{calculatorFormat === "fourScramble" ? teamPlayingHandicap.toFixed(1) : teamPlayingHandicap}</strong></div>}
              </div>
            </section>
            <section className="card teeCard"><div className="cardHead"><div><h2>Course details</h2><p>Isle of Wedmore tee information.</p></div></div><div className="teeTable"><div className="teeTableHead"><span>Tees</span><span>Par</span><span>Rating</span><span>Slope</span></div>{Object.entries(teeData).map(([tee, details]) => <div className="teeTableRow" key={tee}><strong>{tee}</strong><span>{details.par}</span><span>{details.rating.toFixed(1)}</span><span>{details.slope}</span></div>)}</div></section>
          </aside>
        </div>
        <p className="calculatorFootnote">Course Handicap = Handicap Index × (Slope ÷ 113) + (Course Rating − Par). The competition committee may set a different allowance in its terms.</p>
      </section>}
    </main>
  );
}
