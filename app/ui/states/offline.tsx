'use client';
import { useSyncExternalStore } from 'react';
import { Banner } from '@astryxdesign/core/Banner';

/** 4. No internet: keep content on screen and say what still works. */
function subscribe(callback: () => void) {
  window.addEventListener('online', callback);
  window.addEventListener('offline', callback);
  return () => { window.removeEventListener('online', callback); window.removeEventListener('offline', callback); };
}
export function useOnline(): boolean {
  return useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
}

const COPY = {
  en: { title: 'You are offline.', fallback: 'What is on screen stays here. Things that need the internet will wait until you are back online.' },
  my: { title: 'အင်တာနက် မရှိပါ။', fallback: 'မျက်နှာပြင်ပေါ်ရှိ အရာများ ဆက်ရှိနေပါမည်။ အင်တာနက်လိုသော အရာများကို ပြန်ချိတ်ဆက်မိမှ ဆက်လုပ်ပါမည်။' },
};
/** `stillWorks` names what keeps working on this screen (e.g. "Card games and this lesson still work."). */
export function OfflineBanner({ language = 'en', stillWorks }: { language?: 'en' | 'my'; stillWorks?: string }) {
  const online = useOnline();
  if (online) return null;
  const t = COPY[language];
  return <Banner role="status" status="warning" collapsible={false} title={t.title} description={`${stillWorks ? `${stillWorks} ` : ''}${t.fallback}`} />;
}
