const paths = {
  home:'M3 10L12 3l9 7v11h-6v-7H9v7H3Z',
  anime:'M3 6h18v15H3zM8 2l4 4 4-4M10 10l5 3-5 3z',
  manga:'M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5q-5-2-10 1v15',
  calendar:'M3 5h18v16H3zM3 10h18M8 3v4m8-4v4',
  library:'M4 4v16M9 4v16M14 5l5 15',
  profile:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-2a8 6 0 0 1 16 0v2',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
  mark:'M5 3h14v18l-7-5-7 5Z',
  arrow:'M5 19 19 5M6 5h13v13',
  close:'M5 5l14 14M5 19 19 5',
  moon:'M21 13a9 9 0 1 1-10-10 8 8 0 0 0 10 10Z',
  sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
  check:'M3 12l6 6L21 5'
}
export type Glyph=keyof typeof paths
export function Icon({name}:{name:Glyph}) {
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]}/></svg>
}
