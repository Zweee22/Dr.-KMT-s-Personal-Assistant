'use client';
import Link from 'next/link';
import {useEffect,useState} from 'react';
import {caregiverStatuses,permittedCaregiverAction,type ManagedCaregiver,type CaregiverAction} from '@/lib/administration-users';
const labels={approve:'Approve',reject:'Reject',suspend:'Suspend',reactivate:'Reactivate',rename:'Save display name','reset-password':'Send password reset'};
export default function UserManagement(){
 const [users,setUsers]=useState<ManagedCaregiver[]>([]),[page,setPage]=useState(0),[status,setStatus]=useState('all'),[more,setMore]=useState(false),[refresh,setRefresh]=useState(0);
 const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState(''),[names,setNames]=useState<Record<string,string>>({}),[query,setQuery]=useState('');
 useEffect(()=>{
  let active=true;const controller=new AbortController();
  async function load(){setLoading(true);setError('');try{
   const response=await fetch(`/api/admin/users?page=${page}&status=${status}`,{cache:'no-store',signal:controller.signal});const data=await response.json();if(!response.ok)throw Error(data.error??'Unable to load accounts.');
   if(active){setUsers(data.users);setMore(data.hasMore);setNames({});}
  }catch(e){if(active)setError(e instanceof Error?e.message:'Unable to load accounts.');}finally{if(active)setLoading(false);}}
  void load();return()=>{active=false;controller.abort();};
 },[page,status,refresh]);
 async function act(user:ManagedCaregiver,action:CaregiverAction){
  const warning=action==='reset-password'?'Send a private recovery email to this account owner? You will not see their password or recovery link.':action==='rename'?'Save this account display name? Household and parent profiles will not change.':`${labels[action]} ${user.email}? Access restrictions take effect on their next protected request.`;
  if(!window.confirm(warning))return;setBusy(true);setError('');setMessage('');try{const response=await fetch('/api/admin/users',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({userId:user.id,revision:user.revision,action,...(action==='rename'?{name:names[user.id]??user.display_name}:{})})});const data=await response.json();if(!response.ok)throw Error(data.error??'Unable to update the account.');setMessage(data.message);setRefresh(n=>n+1);}catch(e){/* Keep the list on screen: an action failure is shown next to it, not instead of it. */setMessage(`Not changed: ${e instanceof Error?e.message:'Unable to update the account.'}`);}finally{setBusy(false);}
 }
 return <><Link className="cms-back" href="/admin">← Administration</Link><h1>User Management</h1><p>Manage caregiver access. This page does not open private care records.</p>
 <label>Account status<select value={status} disabled={busy} onChange={e=>{setStatus(e.target.value);setPage(0);}}><option value="all">All registrations</option>{caregiverStatuses.map(s=><option key={s} value={s}>{s[0].toUpperCase()+s.slice(1)}</option>)}</select></label>
 <label>Search this page by name or email<input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="e.g. mya@ or Ko Aung"/></label>
 {loading?<p role="status">Loading accounts…</p>:error?<><p role="alert">{error}</p><button disabled={busy} onClick={()=>setRefresh(n=>n+1)}>Refresh accounts</button></>:<>
 {query.trim()&&!users.some(user=>`${user.display_name} ${user.email}`.toLowerCase().includes(query.trim().toLowerCase()))&&<p role="status">No accounts on this page match “{query.trim()}”. Check the spelling, try part of the email, or <button type="button" onClick={()=>setQuery('')}>clear the search</button>.</p>}
 <ul className="cms-library">{users.filter(user=>!query.trim()||`${user.display_name} ${user.email}`.toLowerCase().includes(query.trim().toLowerCase())).map(user=><li key={user.id}><h2>{user.display_name}</h2><p>{user.email}</p><p>Registered {new Intl.DateTimeFormat('en',{dateStyle:'medium'}).format(new Date(user.registered_at))}</p><p>Status: <strong>{user.status[0].toUpperCase()+user.status.slice(1)}</strong>{user.is_administrator?' · Protected administrator':''}{!user.email_confirmed?' · Email confirmation needed':''}</p><p>{user.profile_count} parent profiles · {user.household_count} household associations</p>
 <div className="cms-row-actions">{(['approve','reject','suspend','reactivate'] as const).filter(action=>permittedCaregiverAction(user.status,action,user.is_administrator)).map(action=><button key={action} disabled={busy} onClick={()=>void act(user,action)}>{labels[action]}</button>)}</div>
 <details><summary>Account options</summary><label>Display name<input maxLength={100} disabled={busy} value={names[user.id]??user.display_name} onChange={e=>setNames({...names,[user.id]:e.target.value})}/></label><div className="cms-row-actions"><button disabled={busy||!(names[user.id]??user.display_name).trim()} onClick={()=>void act(user,'rename')}>{labels.rename}</button><button disabled={busy} onClick={()=>void act(user,'reset-password')}>{labels['reset-password']}</button></div></details>
 </li>)}</ul>{!users.length&&<p>No accounts match this status.</p>}
 <nav className="cms-pagination" aria-label="Account pages"><button disabled={busy||page===0} onClick={()=>setPage(n=>n-1)}>Previous</button><span>Page {page+1}</span><button disabled={busy||!more} onClick={()=>setPage(n=>n+1)}>Next</button></nav></>}
 <p role={message.startsWith('Not changed:')?'alert':'status'} className={message.startsWith('Not changed:')?'cms-field-error':undefined}>{message}</p></>;
}
