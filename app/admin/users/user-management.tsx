'use client';
import {useEffect,useState} from 'react';
import {AlertDialog} from '@astryxdesign/core/AlertDialog';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Dialog,DialogHeader} from '@astryxdesign/core/Dialog';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {HStack} from '@astryxdesign/core/HStack';
import {List,ListItem} from '@astryxdesign/core/List';
import {Pagination} from '@astryxdesign/core/Pagination';
import {Selector} from '@astryxdesign/core/Selector';
import {Skeleton} from '@astryxdesign/core/Skeleton';
import {Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Token} from '@astryxdesign/core/Token';
import {VStack} from '@astryxdesign/core/VStack';
import {caregiverStatuses,permittedCaregiverAction,type ManagedCaregiver,type CaregiverAction} from '@/lib/administration-users';
import AdminPage from '../admin-page';
const labels={approve:'Approve',reject:'Reject',suspend:'Suspend',reactivate:'Reactivate',rename:'Save display name','reset-password':'Send password reset'};
const capital=(text:string)=>text[0].toUpperCase()+text.slice(1);
const tone={pending:'orange',approved:'green',rejected:'red',suspended:'gray'} as const;
export default function UserManagement(){
 const [users,setUsers]=useState<ManagedCaregiver[]>([]),[page,setPage]=useState(0),[status,setStatus]=useState('all'),[more,setMore]=useState(false),[refresh,setRefresh]=useState(0);
 const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState(''),[names,setNames]=useState<Record<string,string>>({}),[query,setQuery]=useState('');
 const [pending,setPending]=useState<{user:ManagedCaregiver;action:CaregiverAction}|null>(null),[options,setOptions]=useState<ManagedCaregiver|null>(null);
 useEffect(()=>{
  let active=true;const controller=new AbortController();
  async function load(){setLoading(true);setError('');try{
   const response=await fetch(`/api/admin/users?page=${page}&status=${status}`,{cache:'no-store',signal:controller.signal});const data=await response.json();if(!response.ok)throw Error(data.error??'Unable to load accounts.');
   if(active){setUsers(data.users);setMore(data.hasMore);setNames({});}
  }catch(e){if(active)setError(e instanceof Error?e.message:'Unable to load accounts.');}finally{if(active)setLoading(false);}}
  void load();return()=>{active=false;controller.abort();};
 },[page,status,refresh]);
 function warning(user:ManagedCaregiver,action:CaregiverAction){return action==='reset-password'?'Send a private recovery email to this account owner? You will not see their password or recovery link.':action==='rename'?'Save this account display name? Household and parent profiles will not change.':`${labels[action]} ${user.email}? Access restrictions take effect on their next protected request.`;}
 async function perform(user:ManagedCaregiver,action:CaregiverAction){
  setBusy(true);setError('');setMessage('');try{const response=await fetch('/api/admin/users',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({userId:user.id,revision:user.revision,action,...(action==='rename'?{name:names[user.id]??user.display_name}:{})})});const data=await response.json();if(!response.ok)throw Error(data.error??'Unable to update the account.');setMessage(data.message);setRefresh(n=>n+1);}catch(e){/* Keep the list on screen: an action failure is shown next to it, not instead of it. */setMessage(`Not changed: ${e instanceof Error?e.message:'Unable to update the account.'}`);}finally{setBusy(false);}
 }
 // Every account change is confirmed first; nothing is sent until the administrator agrees.
 function act(user:ManagedCaregiver,action:CaregiverAction){setOptions(null);setPending({user,action});}
 const needle=query.trim().toLowerCase();
 const shown=users.filter(user=>!needle||`${user.display_name} ${user.email}`.toLowerCase().includes(needle));
 return <AdminPage><VStack gap={5}>
  <VStack gap={1}><Heading level={1}>User Management</Heading><Text color="secondary">Manage caregiver access. This page does not open private care records.</Text></VStack>
  <HStack gap={3} wrap="wrap" vAlign="end">
   <Selector label="Account status" isDisabled={busy} value={status} onChange={value=>{setStatus(value??'all');setPage(0);}} options={[{value:'all',label:'All registrations'},...caregiverStatuses.map(s=>({value:s,label:capital(s)}))]}/>
   <TextInput label="Search this page by name or email" type="search" startIcon="search" placeholder="e.g. mya@ or Ko Aung" value={query} onChange={setQuery}/>
  </HStack>
  {loading?<VStack gap={2}><Text role="status" color="secondary">Loading accounts…</Text><Skeleton height={120}/></VStack>:error?<Banner role="alert" status="error" title={error} endContent={<Button isDisabled={busy} onClick={()=>setRefresh(n=>n+1)} label="Refresh accounts"/>} collapsible={false}/>:<>
  {needle&&!shown.length&&<Banner role="status" status="info" title={`No accounts on this page match “${query.trim()}”. Check the spelling, try part of the email, or clear the search.`} endContent={<Button onClick={()=>setQuery('')} label="Clear the search"/>} collapsible={false}/>}
  {shown.length>0&&<List hasDividers edge="flush">{shown.map(user=><ListItem key={user.id} align="start" label={<HStack gap={2} vAlign="center" wrap="wrap"><Text weight="semibold">{user.display_name}</Text><Token label={capital(user.status)} color={tone[user.status as keyof typeof tone]??'default'}/>{user.is_administrator&&<Token label="Protected administrator" color="blue"/>}{!user.email_confirmed&&<Token label="Email confirmation needed" color="yellow"/>}</HStack>} description={<VStack gap={2}>
   <Text color="secondary">{user.email}</Text>
   <Text type="supporting" color="secondary">Registered {new Intl.DateTimeFormat('en',{dateStyle:'medium'}).format(new Date(user.registered_at))} · {user.profile_count} parent profiles · {user.household_count} household associations</Text>
   <HStack gap={2} wrap="wrap">{(['approve','reject','suspend','reactivate'] as const).filter(action=>permittedCaregiverAction(user.status,action,user.is_administrator)).map(action=><Button key={action} isDisabled={busy} onClick={()=>act(user,action)} label={labels[action]}/>)}<Button variant="ghost" isDisabled={busy} onClick={()=>setOptions(user)} label="Account options"/></HStack>
  </VStack>}/>)}</List>}
  {!users.length&&<EmptyState title="No accounts match this status." isCompact/>}
  <Pagination label="Account pages" variant="compact" page={page+1} hasMore={more} isDisabled={busy} onChange={next=>setPage(next-1)}/>
  </>}
  {message&&(message.startsWith('Not changed:')?<Banner role="alert" status="error" title={message} collapsible={false}/>:<Banner role="status" status="success" title={message} collapsible={false}/>)}
  <AlertDialog isOpen={pending!==null} onOpenChange={open=>{if(!open)setPending(null);}} title={pending?`${labels[pending.action]}?`:''} description={pending?warning(pending.user,pending.action):''} actionLabel={pending?labels[pending.action]:'Confirm'} actionVariant={pending&&(pending.action==='suspend'||pending.action==='reject')?'destructive':'primary'} onAction={()=>{const target=pending;setPending(null);if(target)void perform(target.user,target.action);}}/>
  <Dialog isOpen={options!==null} onOpenChange={open=>{if(!open)setOptions(null);}} width={480} purpose="form">
   {options&&<><DialogHeader title="Account options" subtitle={options.email} onOpenChange={open=>{if(!open)setOptions(null);}}/><VStack gap={4} padding={4}>
    <TextInput label="Display name" value={names[options.id]??options.display_name} isDisabled={busy} onChange={value=>setNames({...names,[options.id]:value.slice(0,100)})}/>
    <HStack gap={2} wrap="wrap"><Button variant="primary" isDisabled={busy||!(names[options.id]??options.display_name).trim()} onClick={()=>act(options,'rename')} label={labels.rename}/><Button isDisabled={busy} onClick={()=>act(options,'reset-password')} label={labels['reset-password']}/></HStack>
   </VStack></>}
  </Dialog>
 </VStack></AdminPage>;
}
