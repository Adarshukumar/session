"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight, CalendarDays, Disc3, Headphones, Moon, Sparkles, Sun, TrendingUp } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArtistCard, SongRow } from "./media";
import { Artwork } from "./artwork";
import { usePlayer } from "./player-provider";
import type { HistoryEntry } from "@/lib/contracts";
import { artists } from "@/lib/data";
import { formatDuration, summarizeHistory } from "@/lib/listening";
import { EmptyState, IconButton, SectionHeader } from "./ui";

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const genreColors = ["#8d4053", "#5f6da8", "#69866b", "#b08c59", "#8063a8", "#4d8b91"];

export function StatsPage() {
  const router = useRouter();
  const now = new Date();
  const { allSongs, history } = usePlayer();
  const [remoteHistory, setRemoteHistory] = useState<HistoryEntry[] | null>(null);
  const [period, setPeriod] = useState<"Month" | "Year">("Month");
  const [month, setMonth] = useState(now.getMonth());
  useEffect(() => {
    let cancelled = false;
    fetch("/api/history?limit=1000", { cache: "no-store" }).then((response) => response.ok ? response.json() : Promise.reject(new Error("Stats unavailable"))).then((data: { history: HistoryEntry[] }) => { if (!cancelled) setRemoteHistory(data.history); }).catch(() => undefined);
    return () => { cancelled = true; };
  }, [history.length]);
  const year = now.getFullYear();
  const summary = summarizeHistory(remoteHistory ?? history, allSongs, { year, month: period === "Month" ? month : null });
  const hours = Math.floor(summary.totalSeconds / 3600);
  const minutes = Math.floor(summary.totalSeconds % 3600 / 60);
  const activityMax = Math.max(...summary.activity, 1);
  const topSongIds = summary.topSongs.slice(0, 5).map((item) => item.song.id);

  return <main className="page-content stats-page">
    <header className="subpage-header stats-header"><IconButton label="Go back" onClick={() => router.back()}><ArrowLeft size={20} /></IconButton><div><span className="eyebrow">YOUR MEASURED LOCAL HISTORY</span><h1>Stats</h1></div><div className="stats-period">{(["Month", "Year"] as const).map((item) => <button className={period === item ? "is-active" : ""} key={item} onClick={() => setPeriod(item)}>{item}</button>)}</div></header>
    <div className="stats-filter-row"><div className="stats-date-label"><CalendarDays size={16} />{period === "Month" ? `${monthNames[month]} ${now.getFullYear()}` : String(now.getFullYear())}</div><div className="month-ruler">{months.map((item, index) => <button key={item} className={index === month && period === "Month" ? "is-active" : ""} onClick={() => { setMonth(index); setPeriod("Month"); }}>{item}</button>)}</div></div>
    <section className="stats-hero-grid"><div className="stats-total-card"><span className="eyebrow">MEASURED LISTENING</span><div><strong>{hours}</strong><span>hours</span><strong>{minutes}</strong><span>minutes</span></div><p><TrendingUp size={15} />{summary.trend === null ? `${summary.plays} recorded plays · no earlier baseline` : `${summary.trend >= 0 ? "+" : ""}${summary.trend}% from the previous ${period.toLowerCase()}`}</p><div className="stats-sparkline">{summary.activity.slice(0, 16).map((value, index) => <i key={index} style={{ height: `${Math.max(value > 0 ? 4 : 0, value / activityMax * 100)}%` }} />)}</div></div><Link href={period === "Year" ? "/rewrap" : "/recap"} className="stats-recap-card"><Sparkles size={25} /><span>{period === "Year" ? `${now.getFullYear()} REWRAP` : `${monthNames[month].toUpperCase()} RECAP`}</span><h2>Real plays.<br />Your local story.</h2><strong>Open your recap<ArrowRight size={17} /></strong></Link></section>
    {summary.plays === 0 ? <EmptyState icon={<Headphones size={30} />} title="No listening in this period" body="Play a local preview or an imported track. Measured sessions and play counts will appear here without third-party tracking." action={<Link className="primary-button" href="/library">Open your library</Link>} /> : <>
      <section className="listening-activity"><SectionHeader title="Listening activity" eyebrow="RECORDED ON THIS SERVER" /><div className="activity-chart"><div className="activity-y-labels"><span>{formatDuration(activityMax)}</span><span>{formatDuration(activityMax * .66)}</span><span>{formatDuration(activityMax * .33)}</span><span>0</span></div><div className="activity-bars">{summary.activity.map((value, index) => <span className="activity-bar" key={index} title={`${formatDuration(value)} · ${period === "Month" ? `${monthNames[month]} ${index + 1}` : monthNames[index]}`} style={{ "--bar-height": `${Math.max(value > 0 ? 2 : 0, value / activityMax * 100)}%` } as React.CSSProperties}><i /></span>)}</div></div><div className="activity-days">{period === "Month" ? <><span>{months[month]} 1</span><span>{months[month]} 8</span><span>{months[month]} 15</span><span>{months[month]} 22</span><span>{months[month]} {summary.activity.length}</span></> : <><span>Jan</span><span>Apr</span><span>Jul</span><span>Oct</span><span>Dec</span></>}</div></section>
      <div className="stats-detail-grid"><StatCard icon={<Moon size={22} />} label="YOUR GOLDEN HOUR" value={summary.goldenHour} detail="The hour with the strongest recorded listening activity." /><StatCard icon={<Disc3 size={22} />} label="NEW TRACKS" value={String(summary.newDiscoveries)} detail="Songs played for the first time in this period." /><StatCard icon={<Headphones size={22} />} label="LONGEST SESSION" value={summary.longestSession?.seconds ? formatDuration(summary.longestSession.seconds) : "—"} detail={summary.longestSession ? `${summary.longestSession.date.toLocaleDateString()} · ${summary.longestSession.song?.title ?? "Unknown track"}` : "No measured session yet"} /><StatCard icon={<Sun size={22} />} label="TOP LISTENING DAY" value={summary.topDay} detail="Based on measured listening seconds, not estimates." /></div>
      <section className="stats-top-section"><SectionHeader title="Top songs" eyebrow="RANKED BY TIME, THEN PLAYS" /><div>{summary.topSongs.slice(0, 5).map((item, index) => <div className="stats-song-row" key={item.song.id}><SongRow song={item.song} index={index} queueIds={topSongIds} /><span>{item.plays} plays</span></div>)}</div></section>
      <section className="stats-top-section"><SectionHeader title="Top artists" /><div className="artist-grid">{summary.topArtists.slice(0, 6).map((artist) => artists.some((item) => item.id === artist.id) ? <ArtistCard key={artist.id} artistId={artist.id} /> : <div className="artist-card" key={artist.id}><div className="artist-card-image"><Artwork variant="verity" title="" /></div><h3>{artist.name}</h3><p>{artist.plays} plays</p></div>)}</div></section>
      <section className="stats-genres"><SectionHeader title="Your genre blend" /><div className="genre-blend-bar">{summary.genres.map((genre, index) => <span key={genre.name} style={{ width: `${genre.percent}%`, background: genreColors[index % genreColors.length] }} />)}</div><div className="genre-blend-legend">{summary.genres.map((genre, index) => <span key={genre.name}><i style={{ background: genreColors[index % genreColors.length] }} />{genre.name}<strong>{genre.percent}%</strong></span>)}</div></section>
    </>}
  </main>;
}

function StatCard({ icon, label, value, detail }: { icon: React.ReactNode; label: string; value: string; detail: string }) {
  return <div className="stat-detail-card"><span>{icon}{label}</span><strong>{value}</strong><p>{detail}</p></div>;
}
