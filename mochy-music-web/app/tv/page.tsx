import type { Metadata } from "next";
import { TvPage } from "@/components/tv-page";

export const metadata: Metadata = { title: "Nocturne TV" };
export default function Tv() { return <TvPage />; }
