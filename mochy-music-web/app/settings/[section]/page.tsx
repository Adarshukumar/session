import type { Metadata } from "next";
import { SettingsSectionPage } from "@/components/settings-section-page";
import { getSettingsSection } from "@/lib/settings";

export async function generateMetadata({ params }: { params: Promise<{ section: string }> }): Promise<Metadata> {
  const { section } = await params;
  return { title: getSettingsSection(section)?.title ?? "Settings" };
}

export default async function SettingsSection({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  return <SettingsSectionPage id={section} />;
}
