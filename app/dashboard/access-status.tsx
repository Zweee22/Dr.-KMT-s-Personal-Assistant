'use client';
import {useState} from 'react';
import {createBrowserSupabaseClient} from '@/lib/supabase/client';
import ChangePassword from './change-password';
import AuthShell from '@/app/ui/auth-shell';
import Icon from '@/app/ui/icons';
export default function CaregiverAccessStatus({message}:{message:string}){
 const [error,setError]=useState(''),[busy,setBusy]=useState(false);
 async function leave(){setBusy(true);try{const result=await createBrowserSupabaseClient().auth.signOut({scope:'local'});if(result.error)throw Error();window.location.assign('/');}catch{setError('Unable to sign out. Please try again.');setBusy(false);}}
 return <AuthShell wide>
  <span className="cc-avatar" data-tone="accent"><Icon name="clock"/></span>
  <h1 className="mt-4">Caregiver access</h1>
  <p className="mt-3 text-lg leading-relaxed">{message}</p>
  <div className="mt-6 flex flex-wrap gap-3"><button className="cc-btn cc-btn-primary" disabled={busy} onClick={()=>window.location.reload()}>Check again</button><button className="cc-btn" disabled={busy} onClick={()=>void leave()}><Icon name="logOut" size={20}/>Log out</button></div>
  <p className="cc-help mt-3">After an administrator approves your account, tap Check again — you don&apos;t need to sign in again.</p>
  {error&&<p role="alert" className="cc-alert mt-4" data-tone="danger">{error}</p>}
  <details className="cc-panel mt-8"><summary className="flex items-center gap-2 font-bold"><Icon name="key" size={20}/>Change password</summary><ChangePassword/></details>
 </AuthShell>;
}
