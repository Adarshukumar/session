import Link from "next/link";
import { ArrowLeft, Music2 } from "lucide-react";
import { MochyLogo } from "@/components/mochy-logo";

export default function NotFound() {
  return <main className="not-found"><MochyLogo /><span>404 · LOST THE BEAT</span><Music2 size={44} strokeWidth={1} /><h1>This track isn&apos;t in the queue.</h1><p>The page may have moved, or perhaps it never made the album.</p><Link className="primary-button" href="/"><ArrowLeft size={17} />Back to the music</Link></main>;
}
