'use client';
import {useEffect,useRef,useState} from 'react';
import {createClient,type SupabaseClient} from '@supabase/supabase-js';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {Text} from '@astryxdesign/core/Text';
import {VStack} from '@astryxdesign/core/VStack';
import EntryPage from '@/app/ui/entry-page';
import PasswordField from '@/app/ui/password-field';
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
 async function submit(){if(!ready||!recovery.current||busy)return;if(password.length<8){setError('Use a password of at least 8 characters.');return;}if(password!==confirmation){setError('The passwords do not match.');return;}setBusy(true);setError('');try{const result=await recovery.current.auth.updateUser({password});if(result.error){setError('The password could not be changed. Check the password requirements or request a new recovery email.');return;}await recovery.current.auth.signOut({scope:'local'});setPassword('');setConfirmation('');setReady(false);setDone(true);}catch{setError('Unable to change the password. Please request a new recovery email.');}finally{setBusy(false);}}
 return <EntryPage>
  <VStack gap={5}>
   <Heading level={1} justify="center">Choose a new password</Heading>
   {done?<Banner role="status" status="success" title="Your password has been changed." description="Sign in with your new password. Account approval requirements still apply." collapsible={false}/>
   :ready?<form noValidate onSubmit={e=>{e.preventDefault();void submit();}}>
    <VStack gap={5}>
     <PasswordField label="New password" autoComplete="new-password" description="At least 8 characters." isDisabled={busy} value={password} onChange={setPassword}/>
     <PasswordField label="Confirm new password" autoComplete="new-password" isDisabled={busy} value={confirmation} onChange={setConfirmation}/>
     {error&&<Banner role="alert" status="error" title={error} collapsible={false}/>}
     <Button type="submit" variant="primary" size="lg" width="100%" isLoading={busy} label="Save new password"/>
    </VStack>
   </form>
   :<><Text color="secondary" justify="center">Open the private link from your password-recovery email. If it expired or has already been used, request a new one.</Text><Button href="/auth/forgot-password" variant="primary" size="lg" width="100%" label="Request a new reset link"/></>}
   <Button href="/login" variant="ghost" icon={<Icon icon="chevronLeft"/>} label="Return to sign in"/>
  </VStack>
 </EntryPage>;
}
