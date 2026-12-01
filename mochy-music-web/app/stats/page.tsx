import type { Metadata } from "next";
import { StatsPage } from "@/components/stats-page";

export const metadata: Metadata = { title: "Listening Stats" };
export default function Stats() { return <StatsPage />; }
