"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight, CalendarDays, ChevronDown, Disc3, Headphones, Moon, Sparkles, Sun, TrendingUp } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArtistCard, SongRow } from "./media";
import { songs } from "@/lib/data";
import { IconButton, SectionHeader } from "./ui";

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const activity = [32, 47, 39, 66, 51, 75, 58, 88, 64, 79, 93, 68, 84, 55, 71, 91, 62, 77, 87, 58, 72, 96, 83, 65, 79, 90, 69, 82, 59, 74];

export function StatsPage() {
  const router = useRouter();
  const [period, setPeriod] = useState<"Month" | "Year">("Month");
  const [month, setMonth] = useState("November");
  return <main className="page-content stats-page">
    <header className="subpage-header stats-header"><IconButton label="Go back" onClick={() => router.back()}><ArrowLeft size={20} /></IconButton><div><span className="eyebrow">YOUR LISTENING, IN NUMBERS</span><h1>Stats</h1></div><div className="stats-period">{(["Month", "Year"] as const).map((item) => <button className={period === item ? "is-active" : ""} key={item} onClick={() => setPeriod(item)}>{item}</button>)}</div></header>
    <div className="stats-filter-row"><button><CalendarDays size={16} />{period === "Month" ? `${month} 2026` : "2026"}<ChevronDown size={15} /></button><div className="month-ruler">{months.map((item) => <button key={item} className={item === "Nov" && period === "Month" ? "is-active" : ""} onClick={() => { setMonth(item === "Nov" ? "November" : item); setPeriod("Month"); }}>{item}</button>)}</div></div>
    <section className="stats-hero-grid"><div className="stats-total-card"><span className="eyebrow">TOTAL LISTENING</span><div><strong>42</strong><span>hours</span><strong>18</strong><span>minutes</span></div><p><TrendingUp size={15} />18% more than last month</p><div className="stats-sparkline">{activity.slice(0, 16).map((value, index) => <i key={index} style={{ height: `${value}%` }} />)}</div></div><Link href="/recap" className="stats-recap-card"><Sparkles size={25} /><span>NOVEMBER RECAP</span><h2>Numbers are nice.<br />Your story is better.</h2><strong>Open your recap<ArrowRight size={17} /></strong></Link></section>
    <section className="listening-activity"><SectionHeader title="Listening activity" eyebrow="EVERY DAY HAD A SOUNDTRACK" /><div className="activity-chart"><div className="activity-y-labels"><span>3h</span><span>2h</span><span>1h</span><span>0</span></div><div className="activity-bars">{activity.map((value, index) => <button key={index} title={`${Math.round(value * 1.8)} minutes on November ${index + 1}`} style={{ "--bar-height": `${value}%` } as React.CSSProperties}><i /></button>)}</div></div><div className="activity-days"><span>Nov 1</span><span>Nov 8</span><span>Nov 15</span><span>Nov 22</span><span>Nov 30</span></div></section>
    <div className="stats-detail-grid"><StatCard icon={<Moon size={22} />} label="YOUR GOLDEN HOUR" value="11 PM" detail="When the world got quiet, you pressed play." /><StatCard icon={<Disc3 size={22} />} label="NEW DISCOVERIES" value="47" detail="New artists joined your rotation this month." /><StatCard icon={<Headphones size={22} />} label="LONGEST SESSION" value="3h 24m" detail="November 18 · Late Night Frequencies" /><StatCard icon={<Sun size={22} />} label="TOP LISTENING DAY" value="Saturday" detail="You listened 28% more on Saturdays." /></div>
    <section className="stats-top-section"><SectionHeader title="Top songs" eyebrow="ON REPEAT, FOR GOOD REASON" /><div>{songs.slice(0, 5).map((song, index) => <div className="stats-song-row" key={song.id}><SongRow song={song} index={index} queueIds={songs.slice(0, 5).map((item) => item.id)} /><span>{[38, 31, 27, 22, 19][index]} plays</span></div>)}</div></section>
    <section className="stats-top-section"><SectionHeader title="Top artists" /><div className="artist-grid">{["the-weeknd", "m83", "egzod", "lumen", "alia", "oren"].map((id) => <ArtistCard key={id} artistId={id} />)}</div></section>
    <section className="stats-genres"><SectionHeader title="Your genre blend" /><div className="genre-blend-bar"><span style={{ width: "36%", background: "#8d4053" }} /><span style={{ width: "27%", background: "#5f6da8" }} /><span style={{ width: "21%", background: "#69866b" }} /><span style={{ width: "16%", background: "#b08c59" }} /></div><div className="genre-blend-legend"><span><i style={{ background: "#8d4053" }} />R&B / Pop <strong>36%</strong></span><span><i style={{ background: "#5f6da8" }} />Electronic <strong>27%</strong></span><span><i style={{ background: "#69866b" }} />Indie <strong>21%</strong></span><span><i style={{ background: "#b08c59" }} />Ambient <strong>16%</strong></span></div></section>
  </main>;
}

function StatCard({ icon, label, value, detail }: { icon: React.ReactNode; label: string; value: string; detail: string }) {
  return <div className="stat-detail-card"><span>{icon}{label}</span><strong>{value}</strong><p>{detail}</p></div>;
}
