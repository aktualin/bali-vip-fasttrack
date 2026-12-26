const paths = {
  plane: (
    <>
      <path d="m3 11 2-1 5 1 6-6c3-3 6-2 4 1l-6 7 1 6-2 2-3-6-5 1 1-2z" />
      <path d="M2 21h4M2 18h2M3 6h6" />
    </>
  ),
  greet: (
    <>
      <circle cx="9" cy="7" r="3.5" />
      <path d="M2 20v-2a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v2M15 4a3.5 3.5 0 0 1 0 6.5M17 13a6 6 0 0 1 5 6v1" />
    </>
  ),
  lounge: (
    <>
      <path d="M5 11V7q0-4 4-4h6q4 0 4 4v4M5 19v2m14-2v2" />
      <path d="M6 14v-2a2 2 0 0 0-4 0v4q0 3 3 3h14q3 0 3-3v-4a2 2 0 0 0-4 0v2z" />
    </>
  ),
};
export function ServiceIcon({
  icon,
  className,
}: {
  icon: keyof typeof paths;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="21"
      height="21"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {paths[icon]}
    </svg>
  );
}
