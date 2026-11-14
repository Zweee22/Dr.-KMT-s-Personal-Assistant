'use client';
import {useState} from 'react';
import {createBrowserSupabaseClient} from '@/lib/supabase/client';
import ChangePassword from './change-password';
export default function CaregiverAccessStatus({message}:{message:string}){
 const [error,setError]=useState(''),[busy,setBusy]=useState(false);
 async function leave(){setBusy(true);try{const result=await createBrowserSupabaseClient().auth.signOut({scope:'local'});if(result.error)throw Error();window.location.assign('/');}catch{setError('Unable to sign out. Please try again.');setBusy(false);}}
 return <main className="mx-auto max-w-lg p-8"><h1 className="text-2xl font-bold">Caregiver access</h1><p className="mt-4">{message}</p><button className="mt-6 rounded-lg border p-3" disabled={busy} onClick={()=>void leave()}>Log out</button>{error&&<p role="alert">{error}</p>}<details className="mt-8 rounded-lg border p-4"><summary className="cursor-pointer font-semibold">Change password</summary><ChangePassword/></details></main>;
}
