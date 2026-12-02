import type { Metadata } from "next";
import { DiscoverPage } from "@/components/discover-page";

export const metadata: Metadata = { title: "Discover" };
export default function Discover() { return <DiscoverPage />; }
