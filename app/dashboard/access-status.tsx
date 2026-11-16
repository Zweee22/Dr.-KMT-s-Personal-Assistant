'use client';
import {useState} from 'react';
import {createBrowserSupabaseClient} from '@/lib/supabase/client';
import ChangePassword from './change-password';
export default function CaregiverAccessStatus({message}:{message:string}){
 const [error,setError]=useState(''),[busy,setBusy]=useState(false);
 async function leave(){setBusy(true);try{const result=await createBrowserSupabaseClient().auth.signOut({scope:'local'});if(result.error)throw Error();window.location.assign('/');}catch{setError('Unable to sign out. Please try again.');setBusy(false);}}
 return <main className="mx-auto max-w-lg p-8"><h1 className="text-2xl font-bold">Caregiver access</h1><p className="mt-4">{message}</p><div className="mt-6 flex flex-wrap gap-3"><button className="rounded-lg bg-black px-4 py-3 text-white" disabled={busy} onClick={()=>window.location.reload()}>Check again</button><button className="rounded-lg border p-3" disabled={busy} onClick={()=>void leave()}>Log out</button></div><p className="mt-3 text-sm text-gray-600">After an administrator approves your account, tap Check again — you don&apos;t need to sign in again.</p>{error&&<p role="alert">{error}</p>}<details className="mt-8 rounded-lg border p-4"><summary className="cursor-pointer font-semibold">Change password</summary><ChangePassword/></details></main>;
}
