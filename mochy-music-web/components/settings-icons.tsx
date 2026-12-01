import { AudioLines, Boxes, Database, MonitorSpeaker, Palette, Play, Puzzle, Settings2, SlidersHorizontal, Sparkles } from "lucide-react";

export function SettingsIcon({ name, size = 20 }: { name: string; size?: number }) {
  const props = { size, strokeWidth: 1.8 };
  if (name === "audio") return <AudioLines {...props} />;
  if (name === "play") return <Play {...props} />;
  if (name === "player") return <SlidersHorizontal {...props} />;
  if (name === "palette") return <Palette {...props} />;
  if (name === "storage") return <Database {...props} />;
  if (name === "integrations") return <Boxes {...props} />;
  if (name === "devices") return <MonitorSpeaker {...props} />;
  if (name === "modules") return <Puzzle {...props} />;
  return <Settings2 {...props} />;
}

export function SettingsSparkle() { return <Sparkles size={20} />; }
