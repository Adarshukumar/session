import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArtistPage } from "@/components/artist-page";

export const metadata: Metadata = { title: "Artist" };

export default async function Artist({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[A-Za-z0-9_-]{1,180}$/.test(id)) notFound();
  return <ArtistPage id={id} />;
}
