export type SettingRow = {
  id: string;
  title: string;
  description: string;
  type: "toggle" | "select" | "slider" | "action";
  options?: string[];
  value?: number;
};

export type SettingsSection = { id: string; title: string; description: string; icon: string; rows: SettingRow[] };

export const settingsSections: SettingsSection[] = [
  { id: "audio-lab", title: "Audio Lab", description: "Equalizer, effects, quality, and transitions", icon: "audio", rows: [] },
  { id: "playback", title: "Playback", description: "Crossfade, loudness, video quality, and tempo", icon: "play", rows: [
    { id: "normalize", title: "Loudness compression", description: "Apply real-time dynamics compression for more consistent presence. This is not LUFS metadata normalization.", type: "toggle" },
    { id: "crossfade", title: "Crossfade length", description: "Overlap two Web Audio decks during automatic track transitions.", type: "slider", value: 0 },
    { id: "quality", title: "Default video quality", description: "Choose Auto, or cap locally generated visuals at 360p or 720p.", type: "select", options: ["Auto", "360p", "720p"] },
    { id: "speed", title: "Playback tempo", description: "Change media speed with browser pitch preservation.", type: "select", options: ["0.5×", "0.75×", "1×", "1.25×", "1.5×", "2×"] },
  ] },
  { id: "now-playing", title: "Now Playing", description: "Player gestures, lyrics, and queue", icon: "player", rows: [
    { id: "swipe", title: "Swipe artwork to skip", description: "Change songs with a horizontal artwork gesture.", type: "toggle" },
    { id: "hold", title: "Hold to open Styles", description: "Open Player Studio with a long press on the cover.", type: "toggle" },
    { id: "lyrics", title: "Keep lyrics awake", description: "Request a screen wake lock while the lyrics pane is open, where the browser supports it.", type: "toggle" },
    { id: "marquee", title: "Scroll long titles", description: "Reveal long song titles with a gentle marquee.", type: "toggle" },
  ] },
  { id: "behaviour", title: "App Behaviour", description: "Startup, navigation, and interaction defaults", icon: "settings", rows: [
    { id: "remember", title: "Restore last tab", description: "Return to the last standard app route after a full reload.", type: "toggle" },
    { id: "background", title: "Pause when hidden", description: "Pause active media when the browser tab becomes hidden; playback does not auto-resume.", type: "toggle" },
    { id: "haptics", title: "Touch feedback", description: "Vibrate briefly on controls where the device and browser expose the Vibration API.", type: "toggle" },
  ] },
  { id: "customisation", title: "Customisation", description: "Motion, appearance, fonts, and layout", icon: "palette", rows: [
    { id: "motion", title: "Interface motion", description: "Animate sheets, reveals, covers, and page transitions. Also respects reduced motion.", type: "toggle" },
    { id: "blur", title: "Element blur", description: "Use frosted glass and ambient artwork backdrops.", type: "toggle" },
    { id: "font", title: "Interface font", description: "Use bundled Inter or your system interface font.", type: "select", options: ["Inter", "System default"] },
  ] },
  { id: "storage", title: "Storage", description: "Measured local media, imports, and library data", icon: "storage", rows: [] },
  { id: "integrations", title: "Integrations", description: "Streaming providers, imports, and scrobbling", icon: "integrations", rows: [] },
  { id: "devices", title: "Devices", description: "Browser, TV, and output destinations", icon: "devices", rows: [] },
  { id: "modules", title: "Modules", description: "Optional native Android experiences", icon: "modules", rows: [] },
];

export function getSettingsSection(id: string) { return settingsSections.find((section) => section.id === id); }
