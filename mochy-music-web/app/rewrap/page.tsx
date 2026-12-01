import type { Metadata } from "next";
import { StoryPage } from "@/components/story-page";

export const metadata: Metadata = { title: "2026 Rewrap" };
export default function Rewrap() { return <StoryPage yearly />; }
