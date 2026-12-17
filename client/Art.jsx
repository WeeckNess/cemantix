// Illustration sur une grille de pixels. Les volumes du livre partent de la reliure.
const c = {
  ink: '#231b1c', line: '#603620', shade: '#cc6c22', honey: '#f49824', gold: '#ffc64a',
  cream: '#fff0bd', paper: '#fff6db', edge: '#e8b878', fold: '#f8d993',
  pink: '#ff9380', red: '#d94f36', glass: '#76c0c6', shine: '#fffdf0', teal: '#528898'
}

function Star({ x, y, color, size = 1 }) {
  return <path fill={color} transform={`translate(${x} ${y}) scale(${size})`}
    d="M0 -3h1v2h1v1h2v1H2v1H1v2H0V2h-1V1h-2V0h2v-1h1z"/>
}
function Page() {
  return <>
    <path fill={c.ink} d="M0 0h-4v-1h-5v-1h-8v-1h-12v10h5v1h9v1h7v1h4v1h4z"/>
    <path fill={c.shade} d="M0 8h-5V7h-5V6h-8V5h-9v1h4v1h9v1h7v1h4v1h3z"/>
    <path fill={c.ink} d="M0 0h-3v-2h-3v-1h-4v-1h-5v-1h-7v1h-4V6h8v1h8v1h5v1h5z"/>
    <path fill={c.edge} d="M0 1h-4v-2h-6v-2h-8v-1h-7v9h8v1h8v1h5v1h4z"/>
    <path fill={c.fold} d="M-25 1h11v1h5v1h5v1h3v2h-4V5h-6V4h-7V3h-7z"/>
    <path fill={c.paper} d="M-25 -3h4v-1h6v1h5v1h4v1h3v2h2v3h-3V3h-3V2h-5V1h-6V0h-7z"/>
    <path fill={c.fold} d="M-21 -2h6v1h-6zM-14 -1h5v1h-5zM-8 0h3v1h-3z"/>
  </>
}
function Paw({ x, y }) {
  return <g transform={`translate(${x} ${y})`}>
    <path fill={c.ink} d="M1 0h6v1h2v2h1v3H9v2H7v1H1V8h-2V6h-1V3h1V1h2z"/>
    <path fill={c.gold} d="M1 1h6v1h1v1h1v3H8v1H7v1H1V7H0V6h-1V3h1V2h1z"/>
    <path fill={c.cream} d="M1 2h4v1H1zM0 3h2v1H0z"/>
    <path fill={c.honey} d="M0 6h2V5h1v2h2V5h1v2h1V6h1V4h1v2H8v1H7v1H1V7H0z"/>
  </g>
}
export function Detective() {
  return <svg className="detective" aria-hidden="true" viewBox="0 0 124 55" shapeRendering="crispEdges">
    <g className="sparkle">
      <Star x={32} y={16} color={c.gold}/>
      <Star x={27} y={35} color={c.cream} size={.67}/>
      <Star x={95} y={10} color={c.cream} size={.68}/>
      <Star x={102} y={31} color={c.gold} size={1.18}/>
      <Star x={38} y={3} color={c.cream} size={.55}/>
    </g>
    <path fill={c.honey} d="M18 16h1v1h-1zm19 10h1v1h-1zM87 3h1v1h-1zm26 17h1v1h-1zm-18 20h1v1h-1zM8 32h1v1H8z"/>
    <path fill="var(--decoration)" d="M22 6h1v1h-1zm74 17h1v1h-1zm-60 8h1v1h-1zm72 21h1v1h-1z"/>
    <g fill="var(--decoration)" transform="translate(10 19) rotate(-12)">
      <path d="M2 0h4v2h2v7H6V6H2v3H0V2h2zm0 2v2h4V2z" fillRule="evenodd"/>
    </g>
    <path fill={c.gold} transform="translate(101 11) rotate(12)" d="M0 2h2V0h5v2h2v4H7v1H5v2H3V6h2V5h2V2H2v2H0zM3 10h2v2H3z"/>
    <path fill="var(--shadow)" d="M30 50h10v-1h51v1h5v2H80v1H49v-1H30z"/>
    {/* Queue annelée */}
    <path fill={c.ink} d="M43 40H32v-2h-3V26h-2v-3h-5v1h-2v3h-1v9h1v4h2v3h3v2h4v1h14z"/>
    <path fill={c.honey} d="M41 41H31v-2h-3V27h-2v-3h-4v1h-1v3h-1v7h1v4h2v3h3v2h4v1h11z"/>
    <path fill={c.gold} d="M26 25h-4v2h-1v8h2v-3h3zM28 37h-4v2h1v1h3z"/>
    <path fill={c.shade} d="M21 30h7v3h-7zm4 6h3v2h-5v-1h2zm4 4h3v4h-3z"/>
    {/* Pelage et oreilles */}
    <path fill={c.ink} d="M42 37h-3v-4h-2V20h2v-4h1V7h1V3h4v1h3v2h3v2h2v1h4V8h10v1h4V7h3V5h3V3h5v3h1v11h2v5h2v12h-2v5h-3v5H42z"/>
    <path fill={c.honey} d="M43 38h-3v-6h-2V21h2v-4h1V8h1V4h3v1h3v2h2v2h2v2h5v-1h10v1h5V8h3V6h3V4h3v3h1v11h2v5h2v10h-2v5h-4v5H43z"/>
    <path fill={c.gold} d="M41 30h-2v-8h2v-5h2V6h2v1h2v2h2v2h3v1h5v-2h10v1h5v2h4v4h4v4h3v10h-4v5h-4v2H47v-2h-4v-2h-2z"/>
    <path fill={c.line} d="M43 17V8h2v2h2v2h2v2h-3v1h-1v2zm31-4h1v-2h2V9h2V7h1v10h-2v-2h-4z"/>
    <path fill={c.pink} d="M44 14v-3h1v1h2v1h-2v1zm32-1h1v-2h2v3h-1v-1z"/>
    <path fill={c.shade} d="M52 11h3v5h-2v-2h-1zm6-1h4v5h-1v2h-2v-2h-1zm7 0h3v4h-1v2h-2zM38 23h6v2h-6zm0 5h4v2h-4z"/>
    <path fill={c.cream} d="M45 32h4v-1h5v-3h3v-1h5v1h5v2h4v1h4v6h-6v4H51v-4h-6z"/>
    <path fill={c.ink} d="M47 22h1v-1h4v1h1v6h-1v1h-4v-1h-1zm10 5h5v1h-1v1h-1v2h2v-1h1v2h-3v-1h-1v1h-3v-2h1v1h2v-2h-1v-1h-1zM46 19v-1h2v-1h3v2z"/>
    <path fill={c.shine} d="M48 22h2v2h-2z"/>
    <path fill={c.pink} d="M44 29h5v2h-5zM58 27h3v1h-3z"/>
    <path fill={c.line} d="M34 28h6v1h-6zm2 5h4v-1h2v1h-2v1h-4z"/>
    {/* Loupe */}
    <g transform="translate(73 24)">
      <path fill={c.ink} d="M6 8h5v2h2v2h2v2h2v2h2v4h-2v2h-4v-2h-2v-2H9v-2H7v-2H5z"/>
      <path fill={c.shade} d="M8 11h2v1h2v2h2v2h2v2h1v2h-3v-1h-2v-2h-2v-2H8z"/>
      <path fill={c.ink} d="M-5 -12H5v1h3v2h2v2h1v2h1V5h-1v2h-1v2H8v2H5v1H-5v-1h-2v-1h-2V8h-2V5h-1V-5h1v-2h1v-2h2v-2h3z"/>
      <path fill={c.teal} d="M-4 -10H4v1h3v2h2v3h1v8H9v3H7v2H4v1h-8V9h-3V7h-2V4h-1v-8h1v-3h2v-2h3z"/>
      <path fill={c.glass} d="M-4 -9H4v1h2v2h2v2h1v8H8v2H6v1H4v1h-8V7h-2V6h-2V4h-1v-8h1v-2h2v-2h2z"/>
      <path fill="#ace4e2" d="M-4 -9H4v2H2v2H0v2h-2v2h-2v2h-2v2h-3v-7h1v-2h2v-2h2z"/>
      <path fill={c.ink} d="M-3 -5h6v1h1v9H3v1h-6V5h-1v-9h1z"/>
      <path fill={c.shine} d="M-3 -4h3v3h-3zM1 2h1v1H1zM-7 -4h1v-2h2v2h-1v2h-2zM4 5h2V3h1v2H6v1H4z"/>
    </g>
    <g transform="translate(60 41)"><Page/><g transform="scale(-1 1)"><Page/></g></g>
    <path fill={c.red} d="M45 40h4v1h-1v10h-1v-1h-2v1h-1V41h1z"/>
    <Paw x={39} y={34}/><Paw x={78} y={35}/>
  </svg>
}
