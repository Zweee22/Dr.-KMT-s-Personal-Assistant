'use client';
import {useState} from 'react';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Collapsible} from '@astryxdesign/core/Collapsible';
import {Divider} from '@astryxdesign/core/Divider';
import {Heading} from '@astryxdesign/core/Heading';
import {HStack} from '@astryxdesign/core/HStack';
import {Text} from '@astryxdesign/core/Text';
import {VStack} from '@astryxdesign/core/VStack';
import {createBrowserSupabaseClient} from '@/lib/supabase/client';
import ChangePassword from './change-password';
import EntryPage from '@/app/ui/entry-page';
export default function CaregiverAccessStatus({message}:{message:string}){
 const [error,setError]=useState(''),[busy,setBusy]=useState(false);
 async function leave(){setBusy(true);try{const result=await createBrowserSupabaseClient().auth.signOut({scope:'local'});if(result.error)throw Error();window.location.assign('/');}catch{setError('Unable to sign out. Please try again.');setBusy(false);}}
 return <EntryPage>
  <VStack gap={5}>
   <VStack gap={2}>
    <Heading level={1}>Caregiver access</Heading>
    <Text type="large" weight="normal">{message}</Text>
   </VStack>
   <VStack gap={2}>
    <HStack gap={2} wrap="wrap">
     <Button variant="primary" size="lg" isDisabled={busy} onClick={()=>window.location.reload()} label="Check again"/>
     <Button size="lg" isDisabled={busy} onClick={()=>void leave()} label="Log out"/>
    </HStack>
    <Text type="supporting" color="secondary">After an administrator approves your account, tap Check again — you don&apos;t need to sign in again.</Text>
   </VStack>
   {error&&<Banner role="alert" status="error" title={error} collapsible={false}/>}
   <Divider/>
   <Collapsible trigger={<Text weight="semibold">Change password</Text>} defaultIsOpen={false}><ChangePassword/></Collapsible>
  </VStack>
 </EntryPage>;
}
