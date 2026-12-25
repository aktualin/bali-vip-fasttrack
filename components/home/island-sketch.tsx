import { cn } from "@/lib/utils";

/**
 * Line drawings sit outside the interactive search area. Monochrome sketch on
 * the shadcn foreground token (opacity varies by element weight) so the art
 * adapts to light/dark with the theme; pass className to re-tone a surface.
 */
export function IslandSketch({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1440 360"
      width="1440"
      height="360"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("text-muted-foreground/60", className)}
    >
      <defs>
        <g id="cloud">
          <path d="M0 15h8a11 11 0 0 1 14-7 15 15 0 0 1 28 3 8 8 0 0 1 11 4h10M19 22h24m6 0h4" />
        </g>
        <g id="palm">
          <path d="M0 0q12-33-2-83Q19-48 7 0Z" fill="var(--background)" />
          <path
            d="M-2-83q-35-12-43 27 22-23 43-27-20 7-18 32 10-21 18-32 30 5 37 27 7-34-37-27Q10-102 32-99 11-113-2-83q-7-32-30-33Q-12-102-2-83q-24-25-46-5 26-6 46 5z"
            fill="currentColor"
            fillOpacity="0.08"
          />
        </g>
        <g id="roof">
          <path
            d="M-12 0Q-17 12-35 17l5 3h60l5-3Q17 12 12 0"
            fill="currentColor"
            fillOpacity="0.06"
          />
          <path d="M-29 17h58M-12 20v9m24-9v9M-7 20v9m14-9v9" />
        </g>
      </defs>
      <use href="#cloud" x="54" y="97" />
      <use href="#cloud" x="290" y="194" />
      <path
        d="M-12 228C92 241 193 187 154 154c-38-32-59 43 14 34 37-4 73-36 95-63"
        strokeWidth="2"
        strokeOpacity="0.8"
        strokeDasharray="5 7"
      />
      <g
        transform="translate(280 106) rotate(-35) scale(1.4)"
        strokeOpacity="0.9"
        fill="currentColor"
        fillOpacity="0.1"
      >
        <path d="M-21-1l-6-11h5l10 9 10-1-9-17h6L10-4h11q12 4 1 7H10L-5 20h-6l9-17-18-1z" />
        <path d="M-20 2h20m8 0h14" />
      </g>
      <g strokeOpacity="0.5">
        <path
          d="m-10 308 71-36 49 16q25 9 49-5l60-40 8 2 14-7 75 43 43-10 65 37Z"
          fill="currentColor"
          fillOpacity="0.06"
        />
        <path d="m173 274 32-10 7 3 20-16 8 9 15-1 31 16m-46-36-4 12M0 292q57-13 113 0t90 7m49 3q34-22 83-12t63 12" />
        <path
          d="M1036 304l78-30q13-6 32 0l59 20 117-72 23 5 12-6 94 64v22"
          fill="currentColor"
          fillOpacity="0.06"
        />
        <path d="m1278 250 26-4 18-24 12 27 16-6 6 9 17-7 42 29m-298 29 96-18 67 14" />
      </g>
      <use href="#palm" transform="translate(97 310) rotate(-10) scale(1.1)" />
      <use href="#palm" transform="translate(62 310) rotate(14) scale(.66)" />
      <use href="#cloud" x="1116" y="146" />
      <use href="#cloud" x="1345" y="105" />
      <circle
        cx="1243"
        cy="223"
        r="38"
        fill="currentColor"
        fillOpacity="0.1"
        strokeOpacity="0.6"
      />
      <g
        transform="translate(1293 150)"
        fill="var(--background)"
        strokeOpacity="0.85"
      >
        <path d="M0-22v12m-5 9 5-11 5 11m-12 1h14" />
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <use
            key={i}
            href="#roof"
            transform={`translate(0 ${i * 12 + i * i * 1.25}) scale(${0.44 + i * 0.19})`}
          />
        ))}
        <path d="M-21 120h42v27h-42zm-7 27h56v6h-56zm-7 6h70v6h-70zM-8 147v-21H8v21M0 126v21" />
      </g>
      <use href="#palm" transform="translate(1386 309) rotate(9) scale(1.05)" />
      <path d="M0 309h381m-272 9h56m12 0h20m94 0h32M1102 309h342m-174 8h51m-164 0h80m-5 8h63M1310 74q7-3 12 4 3-9 14-10m-10 25q4-2 8 2 2-6 9-6M180 102q5-3 10 3 4-6 10-6" />
    </svg>
  );
}
