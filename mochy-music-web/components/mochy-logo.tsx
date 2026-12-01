import type { SVGProps } from "react";

export function MochyLogo({ title = "Mochy", ...props }: SVGProps<SVGSVGElement> & { title?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" role="img" aria-label={title} {...props}>
      <path
        d="M49.7 11.8 26.1 19.4a12.8 12.8 0 0 0-8.7 15.9l3.2 10.2c.5 1.6 2.6 1.7 3.3.2l3-6.2c.4-.9 1.5-1.2 2.3-.6l12.7 9.2a12.8 12.8 0 0 0 18-2.9c2.2-3 2.8-6.8 1.7-10.3L52.3 12.8c-.4-1.3-1.6-1.5-2.6-1Z"
        stroke="currentColor"
        strokeWidth="4.4"
        strokeLinejoin="round"
      />
      <path d="m28.2 30.2 5.4-7.8c.7-1 2.1-.6 2.3.6l1.2 8.2" stroke="currentColor" strokeWidth="4.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
