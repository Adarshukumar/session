"use client";

import { Heart, LoaderCircle, MessageCircle, Reply, Send, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { usePlayer } from "./player-provider";

type Note = { id: string; songId: string; body: string; author: string; createdAt: string; likes: number; parentId?: string };
type ProviderComment = { id: string; body: string; author: string; createdAt: string; likes: number };
const storageKey = "nocturne-listener-notes-v1";

function readNotes(): Note[] {
  try { const value = JSON.parse(window.localStorage.getItem(storageKey) ?? "[]") as Note[]; return Array.isArray(value) ? value.filter((note) => note && typeof note.id === "string" && typeof note.body === "string") : []; }
  catch { return []; }
}
function ago(value: string) {
  const time = new Date(value).getTime();
  if (!Number.isFinite(time)) return "Audius";
  const seconds = Math.max(0, (Date.now() - time) / 1000);
  if (seconds < 60) return "just now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  if (seconds < 604800) return `${Math.floor(seconds / 86400)}d ago`;
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" }).format(new Date(time));
}

export function ListenerComments() {
  const { currentSong, preferences, toast } = usePlayer();
  const [notes, setNotes] = useState<Note[]>([]);
  const [providerComments, setProviderComments] = useState<ProviderComment[]>([]);
  const [providerWarning, setProviderWarning] = useState("");
  const [loading, setLoading] = useState(false);
  const [body, setBody] = useState("");
  const [replyTo, setReplyTo] = useState<Note | null>(null);
  const [sort, setSort] = useState<"top" | "latest">("latest");

  useEffect(() => {
    const timer = window.setTimeout(() => { setNotes(readNotes().filter((note) => note.songId === currentSong.id)); setReplyTo(null); }, 0);
    return () => window.clearTimeout(timer);
  }, [currentSong.id]);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => { setProviderComments([]); setProviderWarning("");
    if (currentSong.mediaKind !== "audius") return;
    setLoading(true);
    const id = currentSong.id.replace(/^audius-/, "");
    fetch(`/api/music/comments/audius/${encodeURIComponent(id)}`, { signal: controller.signal }).then(async (response) => {
      const payload = await response.json() as { comments?: ProviderComment[]; warning?: string };
      setProviderComments(payload.comments ?? []); setProviderWarning(payload.warning ?? "");
    }).catch((reason: unknown) => { if (!(reason instanceof Error && reason.name === "AbortError")) setProviderWarning("Audius comments could not be loaded."); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); }); }, 0);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [currentSong.id, currentSong.mediaKind]);

  const save = (next: Note[]) => {
    const all = readNotes();
    const others = all.filter((note) => note.songId !== currentSong.id);
    window.localStorage.setItem(storageKey, JSON.stringify([...next, ...others].slice(0, 1000)));
    setNotes(next);
  };
  const submit = () => {
    const text = body.trim();
    if (!text) return;
    const note: Note = { id: crypto.randomUUID(), songId: currentSong.id, body: text.slice(0, 1200), author: preferences.displayName, createdAt: new Date().toISOString(), likes: 0, parentId: replyTo?.id };
    save([note, ...notes]); setBody(""); setReplyTo(null); toast(replyTo ? "Reply saved on this device" : "Listener note saved on this device");
  };
  const visible = useMemo(() => [...notes].sort((a, b) => sort === "latest" ? b.createdAt.localeCompare(a.createdAt) : b.likes - a.likes), [notes, sort]);
  const roots = visible.filter((note) => !note.parentId);
  const replies = (id: string) => visible.filter((note) => note.parentId === id);
  const total = notes.length + providerComments.length;

  const noteCard = (note: Note, nested = false) => <article className={`noct-comment ${nested ? "is-reply" : ""}`} key={note.id}>
    <span className="noct-comment-avatar">{note.author.trim().charAt(0).toUpperCase() || "N"}</span>
    <div><header><strong>{note.author}</strong><time>{ago(note.createdAt)}</time><span>ON THIS DEVICE</span></header><p>{note.body}</p>
      <footer><button onClick={() => save(notes.map((item) => item.id === note.id ? { ...item, likes: item.likes + 1 } : item))}><Heart size={14} />{note.likes || "Like"}</button>{!nested && <button onClick={() => { setReplyTo(note); setBody(`@${note.author} `); }}><Reply size={14} />Reply</button>}<button aria-label={`Delete note by ${note.author}`} onClick={() => save(notes.filter((item) => item.id !== note.id && item.parentId !== note.id))}><Trash2 size={14} /></button></footer>
      {!nested && replies(note.id).map((reply) => noteCard(reply, true))}
    </div>
  </article>;

  return <section className="noct-comments-panel">
    <div className="noct-comments-heading"><div><span className="noct-eyebrow">LISTENING TOGETHER</span><h2>Comments</h2><p>{total} note{total === 1 ? "" : "s"} and provider comment{total === 1 ? "" : "s"}</p></div><div className="noct-small-tabs">{(["top", "latest"] as const).map((item) => <button key={item} className={sort === item ? "is-active" : ""} onClick={() => setSort(item)}>{item === "top" ? "Top" : "Latest"}</button>)}</div></div>
    <div className="noct-comment-compose"><span className="noct-comment-avatar">{preferences.displayName.charAt(0).toUpperCase()}</span><div>{replyTo && <span className="noct-replying">Replying to {replyTo.author}<button onClick={() => { setReplyTo(null); setBody(""); }}>Cancel</button></span>}<textarea aria-label="Write a listener comment" placeholder={`What does “${currentSong.title}” bring back?`} maxLength={1200} value={body} onChange={(event) => setBody(event.target.value)} /><footer><span>Saved only in this browser · not posted to Audius or Apple</span><button className="noct-button" disabled={!body.trim()} onClick={submit}><Send size={15} />{replyTo ? "Reply" : "Write comment"}</button></footer></div></div>
    {loading && <p className="noct-comment-status"><LoaderCircle className="spin" size={16} />Loading Audius comments…</p>}
    {providerWarning && <p className="noct-comment-status">Public Audius comments are unavailable here. On-device notes still work.</p>}
    {currentSong.mediaKind === "apple" && <p className="noct-comment-status">Apple’s preview API does not supply listener comments. You can still keep a private note for this track.</p>}
    <div className="noct-comments-list">
      {providerComments.map((comment) => <article className="noct-comment is-provider" key={`provider-${comment.id}`}><span className="noct-comment-avatar">{comment.author.charAt(0).toUpperCase()}</span><div><header><strong>{comment.author}</strong><time>{ago(comment.createdAt)}</time><span>AUDIUS</span></header><p>{comment.body}</p><footer><span><Heart size={14} />{comment.likes}</span></footer></div></article>)}
      {roots.map((note) => noteCard(note))}
      {!loading && !total && <div className="noct-player-empty"><MessageCircle size={36} /><h3>Start the conversation</h3><p>No provider comments or local notes yet. Write the first honest one above.</p></div>}
    </div>
  </section>;
}
