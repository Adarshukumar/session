import type { Metadata } from "next";
import { TvPage } from "@/components/tv-page";

export const metadata: Metadata = { title: "Mochy TV" };
export default function Tv() { return <TvPage />; }
