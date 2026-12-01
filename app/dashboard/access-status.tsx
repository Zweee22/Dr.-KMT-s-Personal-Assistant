'use client';
import {useState} from 'react';
import {createBrowserSupabaseClient} from '@/lib/supabase/client';
import ChangePassword from './change-password';
import {Brand} from '@/app/ui/portal/kit';
export default function CaregiverAccessStatus({message}:{message:string}){
 const [error,setError]=useState(''),[busy,setBusy]=useState(false);
 async function leave(){setBusy(true);try{const result=await createBrowserSupabaseClient().auth.signOut({scope:'local'});if(result.error)throw Error();window.location.assign('/');}catch{setError('Unable to sign out. Please try again.');setBusy(false);}}
 return <div className="pt-page">
  <main className="pt-gate">
   <Brand/>
   <section className="pt-panel pt-stack" aria-labelledby="access-title">
    <h1 className="pt-h2" id="access-title">Caregiver access</h1>
    <p className="pt-text">{message}</p>
    <div className="pt-row">
     <button type="button" className="pt-btn is-primary" disabled={busy} onClick={()=>window.location.reload()}>Check again</button>
     <button type="button" className="pt-btn is-ghost" disabled={busy} onClick={()=>void leave()}>Log out</button>
    </div>
    <p className="pt-hint">After an administrator approves your account, tap Check again — you don&apos;t need to sign in again.</p>
    {error&&<p className="pt-notice is-error" role="alert">{error}</p>}
    <details className="pt-more"><summary>Change password</summary><ChangePassword/></details>
   </section>
  </main>
 </div>;
}
