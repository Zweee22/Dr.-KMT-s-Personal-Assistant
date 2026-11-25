'use client';
import { Banner } from '@astryxdesign/core/Banner';
import { List, ListItem } from '@astryxdesign/core/List';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';

/** 7. Permission denied: why we need it, and a way back (plus the alternative). */
type Kind = 'microphone' | 'notifications';
type Lang = 'en' | 'my';
const COPY: Record<Lang, Record<Kind, { why: string; denied: string; steps: { label: string; how: string }[]; instead: string }>> = {
  en: {
    microphone: {
      why: 'The microphone is used only while you hold the Speak button, to turn your words into text. Nothing is recorded otherwise.',
      denied: 'The microphone is turned off for this app.',
      steps: [{ label: 'iPhone / iPad', how: 'Settings → Safari → Microphone → Allow, then reload this page.' }, { label: 'Android', how: 'Tap the lock icon next to the address → Permissions → Microphone → Allow.' }],
      instead: 'You can also type your question instead.',
    },
    notifications: {
      why: 'Notifications let you know when your caregiver replies, even when the app is closed.',
      denied: 'Notifications are turned off for this app.',
      steps: [{ label: 'iPhone / iPad', how: 'Settings → Notifications → Care Companion → Allow Notifications.' }, { label: 'Android', how: 'Tap the lock icon next to the address → Notifications → Allow.' }],
      instead: 'You can still open "Messages from my caregiver" on the home screen at any time.',
    },
  },
  my: {
    microphone: {
      why: 'အသံဖြင့်ပြောမယ် ခလုတ်ကို နှိပ်ထားစဉ်သာ မိုက်ခရိုဖုန်းကို သုံး၍ သင့်စကားကို စာအဖြစ် ပြောင်းပါသည်။',
      denied: 'ဤအက်ပ်အတွက် မိုက်ခရိုဖုန်းကို ပိတ်ထားပါသည်။',
      steps: [{ label: 'iPhone / iPad', how: 'Settings → Safari → Microphone → Allow ကိုရွေးပြီး ဤစာမျက်နှာကို ပြန်ဖွင့်ပါ။' }, { label: 'Android', how: 'လိပ်စာဘေးရှိ သော့ပုံ → Permissions → Microphone → Allow' }],
      instead: 'မေးခွန်းကို စာရိုက်၍လည်း မေးနိုင်ပါသည်။',
    },
    notifications: {
      why: 'အက်ပ်ပိတ်ထားချိန်တွင်ပင် စောင့်ရှောက်သူ ပြန်စာပို့လျှင် အသိပေးချက်ဖြင့် သိနိုင်ပါသည်။',
      denied: 'ဤအက်ပ်အတွက် အသိပေးချက်များကို ပိတ်ထားပါသည်။',
      steps: [{ label: 'iPhone / iPad', how: 'Settings → Notifications → Care Companion → Allow Notifications' }, { label: 'Android', how: 'လိပ်စာဘေးရှိ သော့ပုံ → Notifications → Allow' }],
      instead: 'ပင်မစာမျက်နှာရှိ "စောင့်ရှောက်သူထံမှ စာများ" ကို အချိန်မရွေး ဖွင့်နိုင်ပါသည်။',
    },
  },
};
export function permissionWhy(kind: Kind, language: Lang = 'en') { return COPY[language][kind].why; }
export function PermissionHelp({ kind, language = 'en' }: { kind: Kind; language?: Lang }) {
  const t = COPY[language][kind];
  return <Banner role="status" status="warning" collapsible={false} title={t.denied} description={t.why}>
    <VStack gap={3}>
      <List listStyle="decimal" density="compact">{t.steps.map(step => <ListItem key={step.label} label={<Text><Text weight="bold">{step.label}:</Text> {step.how}</Text>} />)}</List>
      <Text>{t.instead}</Text>
    </VStack>
  </Banner>;
}
