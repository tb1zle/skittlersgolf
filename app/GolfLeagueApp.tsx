"use client";

import { useEffect, useMemo, useState } from "react";

type Team = { id: number; name: string; division: 1 | 2; leaguePoints: number; played: number };
type Entry = Team & { scores: (number | null)[]; joker: boolean; adjustment: number };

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

function total(entry: Entry) { return entry.scores.reduce<number>((sum, value) => sum + (value ?? 0), 0); }

export default function GolfLeagueApp() {
  const [view, setView] = useState<"week" | "table" | "money">("week");
  const [division, setDivision] = useState<1 | 2>(1);
  const [entries, setEntries] = useState<Entry[]>(seed);
  const [saved, setSaved] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [competition, setCompetition] = useState("Individual Stableford");
  const [competitionDate, setCompetitionDate] = useState("2026-07-27");
  const [currentWeek, setCurrentWeek] = useState(15);

  useEffect(() => {
    fetch("/api/league-state").then((response) => response.ok ? response.json() : null).then((result) => {
      if (Array.isArray(result?.state?.entries)) setEntries(result.state.entries);
      if (typeof result?.state?.competition === "string") setCompetition(result.state.competition);
      if (typeof result?.state?.date === "string") setCompetitionDate(result.state.date);
      if (typeof result?.state?.currentWeek === "number") setCurrentWeek(result.state.currentWeek);
    }).catch(() => undefined);
  }, []);
  const current = entries.filter((entry) => entry.division === division);
  const ranked = useMemo(() => [...current].sort((a, b) => total(b) - total(a)), [current]);
  const calculated = ranked.map((entry, index) => ({
    ...entry,
    place: index + 1,
    weeklyPoints: ((index + 1) * (entry.joker ? 2 : 1)) + entry.adjustment,
    prize: prizeByPlace[index],
  }));
  const standings = useMemo(() => ([1, 2] as const).map((div) => ({
    division: div,
    teams: entries
      .filter((entry) => entry.division === div)
      .slice()
      .sort((a, b) => b.leaguePoints - a.leaguePoints),
  })), [entries]);
  const formattedCompetitionDate = useMemo(() => {
    const parsed = new Date(`${competitionDate}T12:00:00`);
    return Number.isNaN(parsed.getTime())
      ? competitionDate
      : new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(parsed);
  }, [competitionDate]);

  function updateScore(id: number, scoreIndex: number, raw: string) {
    setSaved(false);
    setEntries((old) => old.map((entry) => entry.id !== id ? entry : {
      ...entry,
      scores: entry.scores.map((score, i) => i === scoreIndex ? (raw === "" ? null : Number(raw)) : score),
    }));
  }

  async function saveWeek() {
    const organiserKey = window.prompt("Enter the organiser access key to save this week:");
    if (!organiserKey) return;
    const payload = { competition: "Individual Stableford", date: "2026-07-27", entries };
    const response = await fetch("/api/league-state", { method: "POST", headers: { "content-type": "application/json", "x-organiser-key": organiserKey }, body: JSON.stringify(payload) });
    setSaved(response.ok);
    setSaveMessage(response.ok ? "Saved securely" : "Save failed — check the organiser key");
  }

  return (
    <main>
      <header className="topbar">
        <div className="brand"><span className="brandMark">IW</span><div><strong>Isle of Wedmore</strong><small>Skittlers League · 2026</small></div></div>
        <nav aria-label="Main navigation">
          <button className={view === "week" ? "active" : ""} onClick={() => setView("week")}>This week</button>
          <button className={view === "table" ? "active" : ""} onClick={() => setView("table")}>League table</button>
          <button className={view === "money" ? "active" : ""} onClick={() => setView("money")}>Prize money</button>
        </nav>
        <div className="organiser"><span>Competition organiser</span><b>TS</b></div>
      </header>

      {view === "week" && <section className="workspace">
        <div className="pageHeading"><div><span className="eyebrow">Week {currentWeek} of 20</span><h1>{competition}</h1><p>{formattedCompetitionDate} · Enter each team’s scores, then review the automatic placing.</p>{saveMessage && <small className={saved ? "saveOk" : "saveError"}>{saveMessage}</small>}</div><button className="primary" onClick={saveWeek}>{saved ? "Week saved ✓" : "Save week"}</button></div>
        <div className="stepper"><span className="done">1 <b>Set up</b></span><i></i><span className="current">2 <b>Enter scores</b></span><i></i><span>3 <b>Review & publish</b></span></div>
        <div className="contentGrid">
          <section className="card entryCard">
            <div className="cardHead"><div><h2>Team scores</h2><p>Five score boxes match the workbook’s weekly input columns.</p></div><div className="segmented"><button className={division === 1 ? "selected" : ""} onClick={() => setDivision(1)}>Division 1</button><button className={division === 2 ? "selected" : ""} onClick={() => setDivision(2)}>Division 2</button></div></div>
            <div className="scoreHeader"><span>Team</span>{[1,2,3,4,5].map(n => <span key={n}>Score {n}</span>)}<span>Total</span><span>Joker</span></div>
            {current.map((entry) => <div className="scoreRow" key={entry.id}><strong>{entry.name}</strong>{entry.scores.map((score, i) => <input key={i} aria-label={`${entry.name} score ${i+1}`} inputMode="decimal" value={score ?? ""} onChange={(e) => updateScore(entry.id, i, e.target.value)} placeholder="—" />)}<b className="total">{total(entry) || "—"}</b><label className="switch"><input type="checkbox" checked={entry.joker} onChange={() => setEntries(old => old.map(x => x.id === entry.id ? {...x, joker: !x.joker} : x))}/><span></span></label></div>)}
            <div className="hint">Higher total wins for this competition. The competition setting can switch to “lowest wins” for medal-style events.</div>
          </section>
          <aside className="card resultsCard"><div className="cardHead"><div><h2>Live result</h2><p>Calculated as scores are entered</p></div><span className="live">LIVE</span></div>{calculated.map((entry) => <div className="resultRow" key={entry.id}><span className={`place p${entry.place}`}>{entry.place}</span><div><strong>{entry.name}</strong><small>{entry.joker ? "Joker · double points" : `Total ${total(entry) || "—"}`}</small></div><b>{entry.weeklyPoints} pts</b></div>)}<div className="prizeSummary"><span>Weekly prize fund</span><strong>£100.00</strong></div><button className="secondary">Preview printable results</button></aside>
        </div>
      </section>}

      {view === "table" && <section className="workspace"><div className="pageHeading"><div><span className="eyebrow">After {currentWeek} competitions</span><h1>League table</h1><p>Season totals and positions calculated from every published week.</p></div><button className="primary">Print table</button></div><div className="tableGrid">{standings.map(({ division: div, teams: divisionTeams }) => <section className="card leagueCard" key={div}><div className="cardHead"><div><h2>Division {div}</h2><p>Top six teams</p></div></div>{divisionTeams.map((team, i) => <div className="standing" key={team.id}><span className={`place p${i+1}`}>{i+1}</span><strong>{team.name}</strong><span>{team.played} played</span><b>{team.leaguePoints} pts</b></div>)}</section>)}</div></section>}

      {view === "money" && <section className="workspace"><div className="pageHeading"><div><span className="eyebrow">Season ledger</span><h1>Prize money</h1><p>Weekly allocations and each team’s running credit.</p></div><button className="primary">Export report</button></div><section className="card moneyCard"><div className="moneyHero"><div><small>Allocated so far</small><strong>£1,400</strong></div><div><small>Competitions paid</small><strong>14</strong></div><div><small>Weekly fund</small><strong>£100</strong></div></div>{teams.slice().sort((a,b)=>b.leaguePoints-a.leaguePoints).map((team, i)=><div className="moneyRow" key={team.id}><span>{team.name}</span><div><i style={{width:`${35 + (i%5)*12}%`}}></i></div><b>£{[177.5,140,140,132.5,127.5,125,112.5,110,105,100,80,70][i].toFixed(2)}</b></div>)}</section></section>}
    </main>
  );
}
