// 작은 선 아이콘 (이모지 대신)
const base = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true };

export const IconShield = () => (
  <svg {...base}><path d="M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6z" /><path d="M9 12l2 2 4-4" /></svg>
);
export const IconTrend = () => (
  <svg {...base}><path d="M3 17l6-6 4 4 8-8" /><path d="M15 7h6v6" /></svg>
);
export const IconGem = () => (
  <svg {...base}><path d="M6 3h12l3 6-9 12L3 9z" /><path d="M3 9h18M9 3l3 18M15 3l-3 18" /></svg>
);
export const IconBack = () => (
  <svg {...base} width="20" height="20"><path d="M15 18l-6-6 6-6" /></svg>
);
export const Logo = () => (
  <svg viewBox="0 0 32 32" aria-hidden="true">
    <rect x="4" y="12" width="24" height="16" rx="3" fill="#E9D3B4" stroke="#2A2119" strokeWidth="1.5" />
    <rect x="2.5" y="8" width="27" height="6" rx="2" fill="#F2E2CA" stroke="#2A2119" strokeWidth="1.5" />
    <rect x="14" y="8.75" width="4" height="18.5" fill="#C8402B" />
    <path d="M16 8c-3-5-8-4-7-1s5 1 7 1zm0 0c3-5 8-4 7-1s-5 1-7 1z" fill="#C8402B" stroke="#2A2119" strokeWidth="1.2" />
  </svg>
);
