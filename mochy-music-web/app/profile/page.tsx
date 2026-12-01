import type { Metadata } from "next";
import { ProfilePage } from "@/components/profile-page";

export const metadata: Metadata = { title: "Mochy Profile" };
export default function Profile() { return <ProfilePage />; }
