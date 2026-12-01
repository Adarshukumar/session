import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { collections } from "@/lib/data";
import { CollectionPage } from "@/components/collection-page";
import { getCollection } from "@/lib/data";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  return { title: getCollection(id).title };
}

export default async function Collection({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!collections.some((collection) => collection.id === id)) notFound();
  return <CollectionPage id={id} />;
}
