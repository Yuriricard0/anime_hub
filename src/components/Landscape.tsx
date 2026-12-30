// Camadas de relevo determinísticas, sem carregar imagens externas.
export function Landscape() {
  return <svg viewBox="0 0 720 500" aria-hidden="true" className="art">
    <defs>
      <pattern id="dots" width="4" height="4" patternUnits="userSpaceOnUse">
        <circle cx="2" cy="2" r=".85" fill="currentColor"/>
      </pattern>
      <path id="peak" d="M0 402Q170 366 325 188l22 2 12-6 26 4Q503 340 720 354V500H0Z"/>
    </defs>
    <circle cx="418" cy="220" r="197" fill="var(--red)"/>
    <path fill="var(--paper)" d="M110 143l284 2-215 5 136 4H80zm380 91 219-5-97 11 90 2H537z"/>
    <use href="#peak" fill="currentColor"/>
    <path fill="var(--paper)" d="M166 329Q245 281 325 188l22 2 12-6 26 4 88 89-61-46 33 47-53-59 12 41-31-50-6 65-12-60-22 48 7-43-68 85 43-72-48 45 46-57Z"/>
    <use href="#peak" fill="url(#dots)"/>
    {Array.from({length:3}, (_,i) => {
      const y = 333+i*47
      const points = Array.from({length:241},(_,x) =>
        (x*3) + ',' + (y+36*Math.sin(x/47+i*3)+7*Math.sin(x/8)+5*Math.sin(x*19))).join(' ')
      return <g key={i}>
        <polygon points={points+' 720,500 0,500'} fill="var(--paper)"/>
        <polygon points={points+' 720,500 0,500'} fill="currentColor" opacity={.35+i*.32}/>
      </g>
    })}
    <g fill="currentColor" transform="translate(516 300)">
      <path d="M-78 0Q0 13 78 0L68 14H-68ZM-69 19H69V27H-69ZM-61 43H61V50H-61ZM-45 25H-34L-42 158H-62ZM34 25H45L62 158H42ZM-6 24H6V44H-6Z"/>
    </g>
    <path fill="currentColor" d="M89 184q21-1 28 9 9-16 31-18-25 10-30 27-11-14-29-18m69-67q15 1 23 8 6-14 24-16-14 7-22 24-10-11-25-16m32 48q12 0 17 6 7-11 18-12-13 6-17 18Z"/>
  </svg>
}
