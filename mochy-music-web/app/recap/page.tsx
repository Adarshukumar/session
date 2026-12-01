import type { Metadata } from "next";
import { StoryPage } from "@/components/story-page";

export const metadata: Metadata = { title: "Monthly Recap" };
export default function Recap() { return <StoryPage />; }
