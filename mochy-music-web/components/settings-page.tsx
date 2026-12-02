"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { ArrowRight, ChevronRight, Search, Sparkles, X } from "lucide-react";
import { useMemo, useState } from "react";
import { PageHeader } from "./page-header";
import { SettingsIcon } from "./settings-icons";
import { settingsSections } from "@/lib/settings";
import { EmptyState, IconButton } from "./ui";

export function SettingsPage() {
  const [query, setQuery] = useState("");
  const results = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return [];
    return settingsSections.flatMap((section) => {
      const sectionMatch = `${section.title} ${section.description}`.toLowerCase().includes(normalized);
      const rows = section.rows.filter((row) => `${row.title} ${row.description}`.toLowerCase().includes(normalized));
      if (sectionMatch) return [{ section, subtitle: section.description }];
      return rows.map((row) => ({ section, subtitle: row.title }));
    });
  }, [query]);

  return <main className="page-content settings-page">
    <PageHeader title="Settings" />
    <div className="library-search settings-search"><Search size={18} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search settings" aria-label="Search settings" />{query && <IconButton label="Clear settings search" onClick={() => setQuery("")}><X size={16} /></IconButton>}</div>
    <AnimatePresence mode="wait">{query ? <motion.div key="results" className="settings-results" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
      <span className="eyebrow">SETTINGS SEARCH</span><h2>{results.length ? `${results.length} places to look` : "Nothing matched"}</h2>
      {results.length ? <div className="settings-category-list">{results.map(({ section, subtitle }, index) => <SettingsCategory key={`${section.id}-${index}`} id={section.id} title={section.title} description={subtitle} icon={section.icon} />)}</div> : <EmptyState icon={<Search size={27} />} title="Try a different setting" body="Search for audio, motion, playback, storage, lyrics, or integrations." />}</motion.div> : <motion.div key="categories" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
        <Link href="/settings/audio-lab" className="settings-recommended"><span className="eyebrow">RECOMMENDED</span><div><span className="recommended-icon"><SettingsIcon name="audio" size={23} /></span><span><strong>Make your sound yours</strong><small>Explore the Audio Lab</small></span><ArrowRight size={20} /></div></Link>
        <div className="settings-divider" />
        <div className="settings-category-list">{settingsSections.map((section, index) => <motion.div key={section.id} initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * .035 }}><SettingsCategory {...section} /></motion.div>)}</div>
        <div className="settings-web-note"><Sparkles size={20} /><div><strong>Local playback, persistent library</strong><p>Real media, Web Audio DSP, imports, downloads, and preferences work locally. External streaming accounts and Android modules remain explicitly unavailable.</p></div></div>
      </motion.div>}</AnimatePresence>
  </main>;
}

function SettingsCategory({ id, title, description, icon }: { id: string; title: string; description: string; icon: string }) {
  return <Link href={`/settings/${id}`} className="settings-category"><span className="settings-category-icon"><SettingsIcon name={icon} /></span><span><strong>{title}</strong><small>{description}</small></span><ChevronRight size={18} /></Link>;
}
