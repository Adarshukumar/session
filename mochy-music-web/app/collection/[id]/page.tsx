import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CollectionPage } from "@/components/collection-page";

export const metadata: Metadata = { title: "Album" };

export default async function Collection({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^apple-collection-\d{1,20}$/.test(id) && id !== "mochy-offline" && id !== "local-imports") notFound();
  return <CollectionPage id={id} />;
}
