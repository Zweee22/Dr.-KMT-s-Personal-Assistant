'use client';
import Link from 'next/link';
import {useEffect,useRef,useState} from 'react';
import {createClient,type SupabaseClient} from '@supabase/supabase-js';
import AuthShell from '@/app/ui/auth-shell';
import Icon from '@/app/ui/icons';
import PasswordInput from '@/app/ui/password-input';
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
 return <AuthShell>
  <p className="cc-eyebrow">Caregiver account</p>
  <h1 className="mt-1">Choose a new password</h1>
  {done?<p role="status" className="cc-alert mt-5" data-tone="ok">Your password has been changed. Sign in with your new password. Account approval requirements still apply.</p>
  :ready?<form className="mt-6 flex flex-col gap-5" onSubmit={e=>{e.preventDefault();void submit();}}>
   <div className="flex flex-col gap-1.5"><label htmlFor="new-password" className="cc-label">New password</label><PasswordInput id="new-password" className="cc-field cc-field-lg" autoComplete="new-password" minLength={8} required disabled={busy} aria-describedby="new-password-hint" value={password} onChange={e=>setPassword(e.target.value)}/><p id="new-password-hint" className="cc-help">At least 8 characters.</p></div>
   <div className="flex flex-col gap-1.5"><label htmlFor="confirm-password" className="cc-label">Confirm new password</label><PasswordInput id="confirm-password" className="cc-field cc-field-lg" autoComplete="new-password" minLength={8} required disabled={busy} value={confirmation} onChange={e=>setConfirmation(e.target.value)}/></div>
   {error&&<p role="alert" className="cc-alert" data-tone="danger">{error}</p>}
   <button className="cc-btn cc-btn-primary cc-btn-block cc-field-lg" disabled={busy}>Save new password</button>
  </form>
  :<><p className="mt-3 text-muted">Open the private link from your password-recovery email. If it expired or has already been used, request a new one.</p><Link className="cc-btn cc-btn-primary cc-btn-block mt-6" href="/auth/forgot-password">Request a new reset link</Link></>}
  <Link className="cc-link cc-link-target mt-4 gap-2" href="/"><Icon name="arrowLeft" size={20}/>Return to sign in</Link>
 </AuthShell>;
}
