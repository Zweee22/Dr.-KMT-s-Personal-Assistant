'use client';
import { useEffect,useRef,useState } from 'react';
export default function PushTestControl() {
  const [publicKey,setPublicKey]=useState('');const [busy,setBusy]=useState(false);const [message,setMessage]=useState('');const [ready,setReady]=useState(false);
  const pending=useRef(false);
  useEffect(()=>{const controller=new AbortController();async function config(){try{const response=await fetch('/api/companion/push-test',{cache:'no-store',signal:controller.signal});if(response.ok){const value=await response.json();if(typeof value.publicKey==='string'&&!controller.signal.aborted)setPublicKey(value.publicKey);}}catch{/* Hidden when disabled/unavailable. */}}void config();return()=>controller.abort();},[]);
  async function enable() {
    if(pending.current)return;
    if(!window.isSecureContext||!('serviceWorker' in navigator)||!('PushManager' in window)||!('Notification' in window)){setMessage('This device cannot enable reminders. Use the installed iPhone app over HTTPS.');return;}
    if(!window.matchMedia('(display-mode: standalone)').matches&&!(navigator as Navigator & {standalone?:boolean}).standalone){setMessage('Open Care Companion from your iPhone Home Screen, then try again.');return;}
    pending.current=true;setBusy(true);setMessage('');
    try {
      // Permission is requested directly from this tap, before any network await.
      const permission=await Notification.requestPermission();
      if(permission!=='granted'){setMessage('Notifications are not enabled. You can still use Care Companion.');return;}
      const registration=await navigator.serviceWorker.register('/companion/sw.js',{scope:'/companion/'});
      if(!registration.active)await new Promise<void>((resolve,reject)=>{const worker=registration.installing||registration.waiting;if(!worker){reject(new Error());return;}const timer=setTimeout(()=>reject(new Error()),15000);worker.addEventListener('statechange',()=>{if(worker.state==='activated'){clearTimeout(timer);resolve();}else if(worker.state==='redundant'){clearTimeout(timer);reject(new Error());}});});
      const bytes=Uint8Array.from(atob(publicKey.replace(/-/g,'+').replace(/_/g,'/')),char=>char.charCodeAt(0));
      const subscription=await registration.pushManager.getSubscription()||await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes});
      if(subscription.options.applicationServerKey&&Array.from(new Uint8Array(subscription.options.applicationServerKey)).join()!==Array.from(bytes).join())throw new Error('Existing subscription uses another key. Disable this test subscription first.');
      setReady(true);setMessage('Notifications are enabled for this capability test only. No medication reminders are scheduled.');
    }catch{setMessage('Could not enable this test. Check notification settings and try again.');}
    finally{pending.current=false;setBusy(false);}
  }
  async function exportSubscription() {
    if(pending.current)return;pending.current=true;setBusy(true);
    try {
      const registration=await navigator.serviceWorker.getRegistration('/companion/medications');const subscription=await registration?.pushManager.getSubscription();if(!subscription)throw new Error();
      const response=await fetch('/api/companion/push-test',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(subscription.toJSON()),cache:'no-store'});if(!response.ok)throw new Error();
      const file=await response.json();const url=URL.createObjectURL(new Blob([JSON.stringify(file)],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download='care-companion.web-push-test.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),60000);
      setMessage('Private test file exported. Share it only with your test administrator. It expires in 10 minutes.');
    }catch{setMessage('Could not export. Reconnect and try again.');}finally{pending.current=false;setBusy(false);}
  }
  async function disable(){if(pending.current)return;pending.current=true;setBusy(true);try{const registration=await navigator.serviceWorker.getRegistration('/companion/medications');const subscription=await registration?.pushManager.getSubscription();await subscription?.unsubscribe();setReady(false);setMessage('Test subscription disabled.');}catch{setMessage('Could not disable this test subscription. Try again.');}finally{pending.current=false;setBusy(false);}}
  if(!publicKey)return null;
  return <section className="my-5 rounded-xl border bg-white p-4 text-gray-900"><h2 className="text-lg font-semibold">Reminder capability test</h2><p className="mt-2">This only tests notifications. Medication reminders are not active.</p><div className="mt-3 flex flex-wrap gap-3"><button type="button" disabled={busy} onClick={()=>void enable()} className="min-h-12 rounded-xl border px-4 py-3">Enable reminders</button>{ready&&<><button type="button" disabled={busy} onClick={()=>void exportSubscription()} className="min-h-12 rounded-xl border px-4 py-3">Export private test file</button><button type="button" disabled={busy} onClick={()=>void disable()} className="min-h-12 rounded-xl border px-4 py-3">Disable test subscription</button></>}</div>{message&&<p role="status" className="mt-3">{message}</p>}</section>;
}
