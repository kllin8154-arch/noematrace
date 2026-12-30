const paths = {
  trace: 'M3 5h7v3H3zM8 11h8v3H8zM14 17h7v3h-7z',
  graph: 'M9 3h6v5H9zM3 16h6v5H3zM15 16h6v5h-6zM12 8v4m-6 4v-4h12v4',
  alert: 'M10.25 4.6a2 2 0 013.5 0l7.3 13A2 2 0 0119.3 21H4.7a2 2 0 01-1.75-3.4zM12 10v4m0 3h.01',
  budget: 'M10 3a9 9 0 1011 11H10zM14 3v7h7a8.6 8.6 0 00-7-7z',
  report: 'M5 21V3h10l4 4v14zM14 3v5h5M9 12h6m-6 4h4',
  compare: 'M5 4v16M19 4v16M9 8h9l-3-3m0 11H6l3 3',
  close: 'M6 6l12 12M6 18 18 6', left: 'M15 5 8 12l7 7', right: 'M9 5l7 7-7 7',
  prev: 'M5 5v14m14-14L9 12l10 7z', next: 'M19 5v14M5 5l10 7-10 7z',
  play: 'M6 4v16l13-8z', pause: 'M6 5h4v14H6zM14 5h4v14h-4z',
  down: 'M6 9l6 6 6-6', search: 'M17 10.5a6.5 6.5 0 11-13 0 6.5 6.5 0 0113 0zM15 15l5 5',
  upload: 'M12 16V3M7 8l5-5 5 5M4 15v5h16v-5', download: 'M12 3v12M7 10l5 5 5-5M4 16v5h16v-5',
  clock: 'M21 12a9 9 0 11-18 0 9 9 0 0118 0zM12 6v6l4 2',
  token: 'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  dollar: 'M21 12a9 9 0 11-18 0 9 9 0 0118 0zM15 8.5h-4a1.8 1.8 0 000 3.5h2a1.8 1.8 0 010 3.5H9M12 6v2m0 8v2',
  check: 'M5 12l4 4L19 6', error: 'M21 12a9 9 0 11-18 0 9 9 0 0118 0zM9 9l6 6m0-6-6 6',
  panel: 'M3 4h18v16H3zM14 4v16', step: 'M5 5h14M5 12h14M5 19h14',
  sample: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  user_input: 'M8 8a4 4 0 108 0 4 4 0 10-8 0zM4 20a8 6 0 0116 0',
  system_prompt: 'M4 4h16v16H4zM7 9l3 3-3 3m6 0h3',
  llm_call: 'M11 3Q10 11 3 12q7 1 8 9 1-8 8-9-7-1-8-9zM19 3v5m-2.5-2.5h5',
  agent_event: 'M2 12h5l3-8 4 16 3-8h5', tool_call: 'M8 7l-5 5 5 5m8-10 5 5-5 5M14 4l-4 16',
  tool_result: 'M4 4v11h16m-5-5 5 5-5 5', retrieval: 'M4 6l8-3 8 3-8 3zM4 6v12l8 3 8-3V6m-8 3v12',
  final_answer: 'M4 4h16v13H9l-5 4zM8 9h8m-8 4h4', filter: 'M3 6h18M6 12h12M9 18h6',
}
export type IconName = keyof typeof paths
export function Icon({ name, size = 16 }: { name: IconName; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill={name === 'play' || name === 'pause' ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>
}
