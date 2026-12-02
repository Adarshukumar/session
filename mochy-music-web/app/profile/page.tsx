import type { Metadata } from "next";
import { ProfilePage } from "@/components/profile-page";

export const metadata: Metadata = { title: "Nocturne Profile" };
export default function Profile() { return <ProfilePage />; }
