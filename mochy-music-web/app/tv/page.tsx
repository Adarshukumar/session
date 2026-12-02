import type { Metadata } from "next";
import { TvPage } from "@/components/tv-page";

export const metadata: Metadata = { title: "Adu TV" };
export default function Tv() { return <TvPage />; }
