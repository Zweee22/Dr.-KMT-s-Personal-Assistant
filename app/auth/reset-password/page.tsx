'use client';
import Link from 'next/link';
import {useEffect,useRef,useState} from 'react';
import {createClient,type SupabaseClient} from '@supabase/supabase-js';
export default function ResetPasswordPage(){
 const recovery=useRef<SupabaseClient|null>(null),[ready,setReady]=useState(false),[done,setDone]=useState(false),[busy,setBusy]=useState(false),[password,setPassword]=useState(''),[confirmation,setConfirmation]=useState(''),[error,setError]=useState('');
 useEffect(()=>{
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if(!url||!key)return;
  // Recovery is isolated from normal caregiver/parent cookies and storage.
  const client=createClient(url,key,{auth:{flowType:'implicit',storageKey:'care-companion-password-recovery',persistSession:false,autoRefreshToken:false,detectSessionInUrl:true}});recovery.current=client;
  const {data}=client.auth.onAuthStateChange(event=>{if(event==='PASSWORD_RECOVERY'){setReady(true);window.history.replaceState(null,'',window.location.pathname);}});
  return()=>{data.subscription.unsubscribe();recovery.current=null;};
 },[]);
 async function submit(){if(!ready||!recovery.current||busy)return;if(password!==confirmation){setError('The passwords do not match.');return;}setBusy(true);setError('');try{const result=await recovery.current.auth.updateUser({password});if(result.error){setError('The password could not be changed. Check the password requirements or request a new recovery email.');return;}await recovery.current.auth.signOut({scope:'local'});setPassword('');setConfirmation('');setReady(false);setDone(true);}catch{setError('Unable to change the password. Please request a new recovery email.');}finally{setBusy(false);}}
 return <main className="mx-auto max-w-lg p-8"><h1 className="text-2xl font-bold">Choose a new password</h1>{done?<p role="status">Your password has been changed. Sign in with your new password. Account approval requirements still apply.</p>:ready?<form className="mt-6 space-y-4" onSubmit={e=>{e.preventDefault();void submit();}}><label className="block">New password<input className="mt-2 block w-full rounded-lg border p-3" type="password" autoComplete="new-password" minLength={8} required disabled={busy} value={password} onChange={e=>setPassword(e.target.value)}/></label><label className="block">Confirm new password<input className="mt-2 block w-full rounded-lg border p-3" type="password" autoComplete="new-password" minLength={8} required disabled={busy} value={confirmation} onChange={e=>setConfirmation(e.target.value)}/></label><button className="rounded-lg border p-3" disabled={busy}>Save new password</button>{error&&<p role="alert">{error}</p>}</form>:<><p className="my-4">Open the private link from your password-recovery email. If it expired or has already been used, request a new one.</p><Link className="inline-block p-3 underline" href="/auth/forgot-password">Request a new reset link</Link></>}<Link className="mt-6 inline-block p-3 underline" href="/">Return to sign in</Link></main>;
}
