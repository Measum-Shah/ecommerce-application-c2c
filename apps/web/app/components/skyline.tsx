/** Rooftops behind the square. Colours come from the theme, so night falls with dark mode. */
export function Skyline({ className = "" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 1440 200" preserveAspectRatio="xMidYMax slice" className={className}>
      <g fill="var(--far)">
        <path d="M0 110h70V80h50v30h40V60h90v60h60q0-46 45-60 45 14 45 60h70V84h64v40h90V66h40V40h60v26h40v60h70q0-52 52-70 52 18 52 70h80V90h60V56h84v54h70V80h100v40h60V200H0z" />
        <path d="M352 62V34h6v28zM933 58V24h6v34z" />
      </g>
      <g fill="var(--near)">
        <path d="M0 150h110v-30h84v34h96v-46h30v-18h70v18h30v46h120v-28h96v34h110v-54h110v50h90v-34h34v-18h64v18h34v38h120v-26h90v30h86v-42h96V200H0z" />
      </g>
      <g fill="var(--window)">
        {[[128, 132], [152, 132], [330, 120], [352, 120], [374, 120], [566, 142], [592, 142], [760, 120], [788, 120], [816, 120], [1000, 132], [1024, 132], [1180, 142], [1370, 134], [1396, 134], [200, 76], [222, 76], [636, 80], [1130, 74], [1156, 74]].map(([x, y]) => (
          <path key={`${x}-${y}`} d={`M${x} ${y! + 16}v-9q5-9 10 0v9z`} />
        ))}
      </g>
    </svg>
  );
}
