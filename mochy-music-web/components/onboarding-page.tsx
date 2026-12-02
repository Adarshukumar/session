"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, Hand, ListMusic, MousePointer2, Music2, ShieldCheck, Sparkles } from "lucide-react";
import { useRef, useState } from "react";
import { Artwork } from "./artwork";
import { MochyLogo } from "./mochy-logo";
import { songs } from "@/lib/data";
import { usePlayer } from "./player-provider";

const steps = ["Welcome", "Terms", "You", "Gestures", "Done"];

export function OnboardingPage() {
  const router = useRouter();
  const { updatePreference } = usePlayer();
  const [step, setStep] = useState(0);
  const [accepted, setAccepted] = useState(false);
  const [name, setName] = useState("Adarsh");
  const [tasks, setTasks] = useState<Set<string>>(new Set());
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const next = () => setStep((value) => Math.min(4, value + 1));
  const back = () => step === 0 ? router.push("/") : setStep((value) => Math.max(0, value - 1));
  const completeTask = (task: string) => setTasks((old) => new Set(old).add(task));

  return <main className={`onboarding-page onboarding-step-${step}`}>
    <div className="onboarding-ambient" />
    <header className="onboarding-header"><button onClick={back} aria-label="Go back"><ArrowLeft size={20} /></button><MochyLogo /><div>{steps.map((item, index) => <span key={item} className={index <= step ? "is-active" : ""} />)}</div><Link href="/">Skip</Link></header>
    <AnimatePresence mode="wait">
      {step === 0 && <motion.section className="welcome-step" key="welcome" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, x: -80 }}>
        <div className="welcome-languages"><span>नमस्ते</span><span>Hello</span><span>Bonjour</span><span>Hola</span><span>こんにちは</span></div>
        <div className="welcome-character">
          <Image className="character-base" src="/images/onboarding_girl_base.webp" alt="Nocturne's illustrated guide" width={1079} height={1828} priority />
          <Image className="character-layer character-eye-left" src="/images/onboarding_girl_eye_l.webp" alt="" width={127} height={70} />
          <Image className="character-layer character-eye-right" src="/images/onboarding_girl_eye_r.webp" alt="" width={126} height={73} />
          <Image className="character-layer character-eye-left-closed" src="/images/onboarding_girl_eye_l_closed.webp" alt="" width={122} height={37} />
          <Image className="character-layer character-eye-right-closed" src="/images/onboarding_girl_eye_r_closed.webp" alt="" width={125} height={32} />
          <Image className="character-layer character-mouth" src="/images/onboarding_girl_mouth.webp" alt="" width={98} height={107} />
          <Image className="character-layer character-hair" src="/images/onboarding_girl_hair.webp" alt="" width={631} height={637} />
          <div className="character-phone"><MochyLogo /><Artwork variant="royalty" title="" rounded /><span>Made for you</span></div>
          <Image className="character-layer character-hand" src="/images/onboarding_girl_phone_hand.webp" alt="" width={356} height={282} />
        </div>
        <div className="welcome-copy"><span className="eyebrow">YOUR MUSIC, BUT MORE YOURS</span><h1>Say hello to<br /><em>Nocturne.</em></h1><p>A beautiful, personal place for the songs that make you feel something.</p><button className="primary-button" onClick={next}>Let&apos;s get started<ArrowRight size={18} /></button></div>
      </motion.section>}
      {step === 1 && <motion.section className="terms-step onboarding-center-step" key="terms" initial={{ opacity: 0, x: 70 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -60 }}><ShieldCheck size={44} strokeWidth={1.3} /><span className="eyebrow">A QUICK, HUMAN AGREEMENT</span><h1>Your music is yours.<br />Let&apos;s keep it that way.</h1><div className="terms-points"><div><Check size={18} /><p><strong>No external account is required.</strong> Preferences and library state stay in this browser and on this Nocturne server.</p></div><div><Check size={18} /><p><strong>No streaming accounts are contacted.</strong> External providers are marked Not configured. Local previews and imports play directly.</p></div><div><Check size={18} /><p><strong>Open by design.</strong> The original project and this web implementation remain inspectable.</p></div></div><label className="terms-check"><input type="checkbox" checked={accepted} onChange={(event) => setAccepted(event.target.checked)} /><span><Check size={15} /></span>I understand and want to continue</label><button className="primary-button" disabled={!accepted} onClick={next}>Continue<ArrowRight size={18} /></button></motion.section>}
      {step === 2 && <motion.section className="profile-setup-step onboarding-center-step" key="profile" initial={{ opacity: 0, x: 70 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -60 }}><span className="eyebrow">MAKE YOURSELF AT HOME</span><h1>What should we<br />call you?</h1><div className="setup-profile-card"><div className="setup-avatar"><Image src="/images/avatar.webp" alt="Local demo avatar" width={105} height={105} /></div><label><span>YOUR NAME</span><input value={name} onChange={(event) => setName(event.target.value)} maxLength={24} /></label><small>LOCAL WEB PROFILE</small></div><p>You can change this later. No cloud profile is created in this web preview.</p><button className="primary-button" disabled={!name.trim()} onClick={() => { updatePreference({ displayName: name.trim() }); next(); }}>That&apos;s me<ArrowRight size={18} /></button></motion.section>}
      {step === 3 && <motion.section className="gesture-step" key="gestures" initial={{ opacity: 0, x: 70 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -60 }}><div className="gesture-intro"><span className="eyebrow">A FEW THINGS YOUR FINGERS SHOULD KNOW</span><h1>Less hunting.<br />More touching.</h1><p>Try each little interaction. You&apos;ll know them by heart in no time.</p><div className="gesture-progress">{[0,1,2].map((item) => <span key={item} className={tasks.size > item ? "is-active" : ""} />)}</div></div><div className="gesture-cards">
        <GestureCard title="Hold the cover" body="Open Player Studio and make it yours." icon={<MousePointer2 size={18} />} done={tasks.has("hold")}><button className={`gesture-demo-cover ${tasks.has("hold") ? "is-done" : ""}`} onPointerDown={() => { holdTimer.current = setTimeout(() => completeTask("hold"), 600); }} onPointerUp={() => { if (holdTimer.current) clearTimeout(holdTimer.current); }} onPointerLeave={() => { if (holdTimer.current) clearTimeout(holdTimer.current); }}><Artwork variant={songs[2].cover} title="Hold this cover" rounded /><span>{tasks.has("hold") ? <Check size={22} /> : <Hand size={22} />}</span></button></GestureCard>
        <GestureCard title="Swipe to skip" body="Move between songs without aiming at buttons." icon={<ArrowRight size={18} />} done={tasks.has("swipe")}><motion.button className="gesture-swipe-demo" drag="x" dragConstraints={{ left: 0, right: 0 }} onDragEnd={(_, info) => { if (Math.abs(info.offset.x) > 45) completeTask("swipe"); }} onDoubleClick={() => completeTask("swipe")}><Artwork variant={songs[4].cover} title="Swipe this cover" rounded /><span>← swipe →</span></motion.button></GestureCard>
        <GestureCard title="Tap for lyrics" body="The words are always one touch away." icon={<ListMusic size={18} />} done={tasks.has("lyrics")}><button className={`gesture-lyrics-demo ${tasks.has("lyrics") ? "is-done" : ""}`} onClick={() => completeTask("lyrics")}><span>The city sleeps</span><strong>but we don&apos;t</strong><small>Silver static on the radio</small><i>{tasks.has("lyrics") ? <Check size={17} /> : <Music2 size={17} />}</i></button></GestureCard>
      </div><div className="gesture-next"><span>{tasks.size}/3 gestures tried</span><button className="primary-button" disabled={tasks.size < 3} onClick={next}>I&apos;ve got it<ArrowRight size={18} /></button></div></motion.section>}
      {step === 4 && <motion.section className="done-step onboarding-center-step" key="done" initial={{ opacity: 0, scale: .95 }} animate={{ opacity: 1, scale: 1 }}><div className="confetti" aria-hidden="true">{Array.from({ length: 28 }, (_, index) => <i key={index} style={{ "--confetti": index } as React.CSSProperties} />)}</div><div className="done-mark"><MochyLogo /><Sparkles size={28} /></div><span className="eyebrow">ALL SET, {name.toUpperCase()}</span><h1>Go find your<br />next favorite.</h1><p>Your local player is ready. Built-in entries are original previews; you can also import and play your own media.</p><button className="primary-button" onClick={() => { updatePreference({ displayName: name.trim(), onboarded: true }); router.push("/"); }}>Take me to the music<ArrowRight size={18} /></button></motion.section>}
    </AnimatePresence>
    <footer className="onboarding-footer"><span>NOCTURNE · WEB PLAYER</span><span>{String(step + 1).padStart(2, "0")} / 05</span></footer>
  </main>;
}

function GestureCard({ title, body, icon, done, children }: { title: string; body: string; icon: React.ReactNode; done: boolean; children: React.ReactNode }) {
  return <div className={`gesture-card ${done ? "is-done" : ""}`}><div className="gesture-demo">{children}</div><div className="gesture-card-copy"><span>{done ? <Check size={18} /> : icon}</span><div><h3>{title}</h3><p>{body}</p></div></div></div>;
}
