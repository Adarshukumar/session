"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, UserRound } from "lucide-react";
import { MochyLogo } from "./mochy-logo";
import { IconButton } from "./ui";

export function PageHeader({ title, back = false, children }: { title?: string; back?: boolean; children?: React.ReactNode }) {
  const router = useRouter();
  return <header className={`page-header ${back ? "page-header--back" : ""}`}>
    <div className="page-header-leading">
      {back ? <IconButton label="Go back" onClick={() => router.back()}><ArrowLeft size={21} /></IconButton> : <Link href="/" className="brand-mark" aria-label="Nocturne home"><MochyLogo /></Link>}
      {title && <h1>{title}</h1>}
    </div>
    <div className="page-header-actions">{children}<Link href="/profile" className="avatar-button" aria-label="Open Nocturne profile"><UserRound size={19} /></Link></div>
  </header>;
}
