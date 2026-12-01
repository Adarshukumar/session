export type SettingRow = {
  id: string;
  title: string;
  description: string;
  type: "toggle" | "select" | "slider" | "action";
  options?: string[];
  value?: number;
};

export type SettingsSection = {
  id: string;
  title: string;
  description: string;
  icon: string;
  rows: SettingRow[];
};

export const settingsSections: SettingsSection[] = [
  { id: "audio-lab", title: "Audio Lab", description: "Equalizer, effects, quality, and transitions", icon: "audio", rows: [] },
  { id: "playback", title: "Playback", description: "Crossfade, normalization, and playback behavior", icon: "play", rows: [
    { id: "gapless", title: "Gapless playback", description: "Keep album transitions uninterrupted when the source supports it.", type: "toggle" },
    { id: "normalize", title: "Normalize volume", description: "Balance perceived loudness between tracks.", type: "toggle" },
    { id: "crossfade", title: "Crossfade length", description: "Blend the end of one song into the next.", type: "slider", value: 6 },
    { id: "resume", title: "Resume on connect", description: "Continue playback when an output device connects.", type: "toggle" },
    { id: "quality", title: "Streaming quality", description: "Choose the default quality for new streams.", type: "select", options: ["Auto", "High", "Very high", "Lossless"] },
  ] },
  { id: "now-playing", title: "Now Playing", description: "Player gestures, lyrics, and queue", icon: "player", rows: [
    { id: "swipe", title: "Swipe artwork to skip", description: "Change songs with a horizontal artwork gesture.", type: "toggle" },
    { id: "hold", title: "Hold to open Styles", description: "Open Player Studio with a long press on the cover.", type: "toggle" },
    { id: "lyrics", title: "Keep lyrics awake", description: "Prevent the display from sleeping on the lyrics page.", type: "toggle" },
    { id: "marquee", title: "Scroll long titles", description: "Reveal full song and artist names with a gentle marquee.", type: "toggle" },
    { id: "transport", title: "Transport layout", description: "Choose which controls surround play and pause.", type: "select", options: ["Three buttons", "Ten seconds", "Queue and repeat"] },
  ] },
  { id: "behaviour", title: "App Behaviour", description: "Startup, navigation, and interaction defaults", icon: "settings", rows: [
    { id: "remember", title: "Restore last tab", description: "Return to the tab and nested page you last used.", type: "toggle" },
    { id: "background", title: "Pause when hidden", description: "Pause demo transport when the browser tab is hidden.", type: "toggle" },
    { id: "startup", title: "Startup page", description: "Choose where Mochy opens.", type: "select", options: ["Home", "Search", "Library", "Last visited"] },
    { id: "haptics", title: "Touch feedback", description: "Use subtle feedback where the device and browser support it.", type: "toggle" },
  ] },
  { id: "customisation", title: "Customisation", description: "Motion, appearance, fonts, and layout", icon: "palette", rows: [
    { id: "motion", title: "Interface motion", description: "Animate sheets, reveals, covers, and page transitions. Also respects reduced motion.", type: "toggle" },
    { id: "blur", title: "Element blur", description: "Use frosted glass and ambient artwork backdrops.", type: "toggle" },
    { id: "reveal", title: "First-appearance reveals", description: "Lift newly loaded sections into place.", type: "toggle" },
    { id: "speed", title: "Animation speed", description: "Scale supported interface animations.", type: "select", options: ["0.5×", "0.75×", "1×", "1.5×", "2×"] },
    { id: "font", title: "Interface font", description: "Inter is bundled locally with this port.", type: "select", options: ["Inter", "System default"] },
  ] },
  { id: "storage", title: "Storage", description: "Cache, downloads, and local data", icon: "storage", rows: [
    { id: "cache", title: "Artwork cache", description: "Locally rendered artwork keeps this demo lightweight.", type: "action" },
    { id: "wifi", title: "Download on Wi-Fi only", description: "Used when a downloads adapter is connected.", type: "toggle" },
    { id: "limit", title: "Cache size limit", description: "Set the maximum local media cache size.", type: "select", options: ["256 MB", "512 MB", "1 GB", "Unlimited"] },
  ] },
  { id: "integrations", title: "Integrations", description: "Streaming providers, imports, and scrobbling", icon: "integrations", rows: [] },
  { id: "devices", title: "Devices", description: "Browser, TV, and output destinations", icon: "devices", rows: [
    { id: "remote", title: "Remote keyboard controls", description: "Use arrows, Enter, and media keys in the TV interface.", type: "toggle" },
    { id: "output", title: "Preferred output", description: "Browser audio output selection depends on platform support.", type: "select", options: ["System default", "This browser"] },
  ] },
  { id: "modules", title: "Modules", description: "Optional native Mochy experiences", icon: "modules", rows: [] },
];

export function getSettingsSection(id: string) {
  return settingsSections.find((section) => section.id === id);
}
