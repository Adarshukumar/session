import type { SVGProps } from "react";

export function NocturneLogo({ title = "Nocturne", className = "", ...props }: SVGProps<SVGSVGElement> & { title?: string }) {
  return <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shapeRendering="crispEdges" role="img" aria-label={title} className={`nocturne-logo ${className}`.trim()} {...props}>
    <rect width="16" height="16" rx="2" fill="#111110" />
    <path fill="#f1f0ec" d="M5 1h4v1h-4zM4 2h6v1h-6zM3 3h3v1h-3zM8 3h3v1h-3zM2 4h3v2h-3zM9 4h3v2h-3zM2 6h3v2h-3zM9 6h3v2h-3zM2 8h10v2h-10zM1 10h3v4h-3zM10 10h2v2h-2z" />
    <path fill="#4a6bff" d="M11 8h1v1h-1zM11 9h2v1h-2zM11 10h3v1h-3zM11 11h4v1h-4zM11 12h5v1h-5zM11 13h3v1h-3zM11 14h1v1h-1zM13 14h2v1h-2z" />
  </svg>;
}
