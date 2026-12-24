/** Simple product drawings, so the demo needs no image files. */
export function ProductArt({ id, className }: { id: string; className?: string }) {
  return (
    <svg viewBox="0 0 320 240" className={className} aria-hidden="true">
      <ellipse cx="160" cy="205" rx="118" ry="8" fill="#0a2540" opacity=".08" />
      {id === "1" && <Socks />}
      {id === "2" && <Sneaker />}
      {id === "3" && <Tote />}
      {id === "4" && <LeatherShoe />}
    </svg>
  );
}

function Socks() {
  const sock = "M0 0h46v84c0 10 5 16 14 22l26 17c16 11 9 35-11 35H52c-10 0-19-3-27-9L9 137C3 132 0 126 0 118z";
  return (
    <>
      {[{ x: 62, c: "#2f7d61" }, { x: 116, c: "#f2f5f3" }, { x: 170, c: "#1d3b50" }].map(({ x, c }) => (
        <g key={x} transform={`translate(${x} 42)`}>
          <path d={sock} fill={c} stroke="#0a2540" strokeOpacity=".18" />
          <path d="M0 0h46v20H0z" fill="#0a2540" opacity=".14" />
          <path d="M0 27h46M0 33h46" stroke="#e8a33d" strokeWidth="3" />
          <path d="M70 126c16 11 9 32-9 32h-8c12-8 16-20 17-32z" fill="#0a2540" opacity=".16" />
        </g>
      ))}
    </>
  );
}

function Tote() {
  return (
    <>
      <path d="M118 92c0-66 84-66 84 0" fill="none" stroke="#6b4a2b" strokeWidth="9" />
      <path d="M76 88h168l12 104c1 7-4 12-11 12H75c-7 0-12-5-11-12z" fill="#c89b62" />
      <path d="M66 172h188l2 20c1 7-4 12-11 12H75c-7 0-12-5-11-12z" fill="#33404d" />
      <path d="M112 118h96v40h-96z" fill="#b98a50" stroke="#6b4a2b" strokeWidth="2" />
      <path d="M112 128h96" stroke="#6b4a2b" strokeWidth="3" strokeDasharray="5 3" />
    </>
  );
}

function Sneaker() {
  return (
    <>
      <path d="M46 172c-6-28-4-62 6-88 3-8 13-9 18-2 9 13 26 15 40 6l14-9c6-4 13-2 17 4l28 38c8 11 20 18 33 21l42 10c20 5 32 12 33 24z" fill="#2f5fa8" />
      <path d="M46 172c-4-20-4-42 0-62 18 6 30 26 32 62z" fill="#0a2540" opacity=".2" />
      <path d="M122 92l18-12M132 106l18-12M143 120l17-12M155 133l15-12" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
      <path d="M228 154c28 4 46 9 49 22h-66c0-11 6-20 17-22z" fill="#fff" />
      <path d="M38 168h240c8 0 10 8 6 15-6 11-17 17-30 17H62c-16 0-26-12-24-32z" fill="#fff" stroke="#0a2540" strokeOpacity=".2" />
      <path d="M41 184h242" stroke="#c43d3d" strokeWidth="3" />
    </>
  );
}

function LeatherShoe() {
  return (
    <>
      <path d="M44 178c-4-26-3-58 5-82 24 9 52 8 76-6 6 24 28 42 58 48l58 13c24 5 38 13 40 27z" fill="#6f3f22" />
      <path d="M49 96c24 9 52 8 76-6 2 8 5 14 9 20-26 14-58 17-88 10 0-8 1-16 3-24z" fill="#56301a" />
      <path d="M190 140c-8 12-12 25-12 38" fill="none" stroke="#3f2211" strokeWidth="2.500" strokeDasharray="4 3" />
      <path d="M96 178c2-22 14-38 36-46" fill="none" stroke="#3f2211" strokeWidth="2.500" strokeDasharray="4 3" />
      <path d="M128 112l18-10M138 124l18-11M150 134l17-11" stroke="#2b170b" strokeWidth="4" strokeLinecap="round" />
      <path d="M214 150c22 3 44 9 52 18" fill="none" stroke="#b27a55" strokeWidth="4" strokeLinecap="round" opacity=".7" />
      <path d="M42 176h240c6 0 7 12 0 13H112l-6 13H46c-5-8-6-18-4-26z" fill="#22150d" />
    </>
  );
}
