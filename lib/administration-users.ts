export const caregiverStatuses=['pending','approved','rejected','suspended'] as const;
export type CaregiverStatus=typeof caregiverStatuses[number];
export type ManagedCaregiver={id:string;display_name:string;email:string;registered_at:string;status:CaregiverStatus;revision:number;is_administrator:boolean;email_confirmed:boolean;profile_count:number;household_count:number};
export const caregiverActions=['approve','reject','suspend','reactivate','rename','reset-password'] as const;
export type CaregiverAction=typeof caregiverActions[number];
export function permittedCaregiverAction(status:CaregiverStatus,action:CaregiverAction,protectedAdmin=false){
 if(action==='rename'||action==='reset-password')return true;
 if(protectedAdmin)return false;
 return action==='approve'?status==='pending'||status==='rejected':action==='reject'?status==='pending':action==='suspend'?status==='approved':action==='reactivate'&&status==='suspended';
}
export function validCaregiverName(value:unknown):value is string{return typeof value==='string'&&value.trim().length>0&&value.length<=100&&!/[\u0000-\u001f\u007f]/.test(value);}
export function projectManagedCaregiver(row:ManagedCaregiver):ManagedCaregiver {
 return {id:row.id,display_name:row.display_name,email:row.email,registered_at:row.registered_at,status:row.status,revision:row.revision,is_administrator:row.is_administrator,email_confirmed:row.email_confirmed,profile_count:row.profile_count,household_count:row.household_count};
}
