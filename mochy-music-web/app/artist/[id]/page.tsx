import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { artists } from "@/lib/data";
import { ArtistPage } from "@/components/artist-page";
import { getArtist } from "@/lib/data";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  return { title: getArtist(id).name };
}

export default async function Artist({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!artists.some((artist) => artist.id === id)) notFound();
  return <ArtistPage id={id} />;
}
