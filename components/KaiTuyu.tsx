import { useId } from "react";

// KAI Koç'un işareti: eğik duran bir kuş tüyü. Tüyün dikeni ve kılçıkları boşluk olarak oyulur,
// bu yüzden tek bir renk geçişiyle hem koyu hem açık zeminde okunur.
const TUY = "M5.4 17.2C4.8 11 10 5 21.4 2.8C22 10.4 17.4 17.2 9.6 18.8C7.9 19.2 6.5 18.5 5.4 17.2Z";
const DIKEN = "M3.4 21.4C8 16 12.5 10 20.2 3.8";
const KILCIKLAR = "M7.6 16.4L14.4 14.7M7.6 16.4L8.3 6.4M10.0 13.6L16.8 12.1M10.0 13.6L11.0 3.7M12.6 10.8L19.5 9.5M12.6 10.8L14.0 0.9M15.5 7.9L22.5 7.0M15.5 7.9L17.4 -2.0";

export function KaiTuyu({ className }: { className?: string }) {
  const kimlik = `kai-tuy-${useId().replace(/:/g, "")}`;
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={className}>
      <defs>
        <linearGradient id={`${kimlik}-renk`} x1="4" y1="3" x2="20" y2="21" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#7dd3fc" />
          <stop offset="0.55" stopColor="#3b82f6" />
          <stop offset="1" stopColor="#8b5cf6" />
        </linearGradient>
        <mask id={`${kimlik}-oyuk`} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
          <rect width="24" height="24" fill="#fff" />
          <g fill="none" stroke="#000" strokeLinecap="round">
            <path d={DIKEN} strokeWidth="0.9" />
            <path d={KILCIKLAR} strokeWidth="0.8" />
          </g>
        </mask>
      </defs>
      <g mask={`url(#${kimlik}-oyuk)`}><path fill={`url(#${kimlik}-renk)`} d={TUY} /></g>
      <path d="M3.4 21.4L6.6 17.8" fill="none" stroke={`url(#${kimlik}-renk)`} strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}

// Alt menü için çizgi hâli (currentColor ile boyanır).
export function KaiTuyuCizgisi() {
  return (
    <>
      <path d={TUY} />
      <path d={DIKEN} />
      <path d="M9.1 14.7L12.4 13.9M9.1 14.7L9.5 10.3M12.6 10.8L15.8 10.2M12.6 10.8L13.2 6.6" />
    </>
  );
}
