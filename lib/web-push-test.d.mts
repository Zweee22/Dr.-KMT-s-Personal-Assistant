export type PushTestConfig = {publicKey: string;privateKey: string;subject: string};
export type TestSubscription = {endpoint: string;keys:{p256dh:string;auth:string}};
export function pushTestConfig(env: Record<string,string|undefined>): PushTestConfig;
export function validatePushSubscription(value: unknown): TestSubscription;
export function exportPushTest(subscription: unknown,config: PushTestConfig,now?:number): {version:number;subscription:TestSubscription;publicKey:string;expiresAt:number;signature:string};
export function verifyPushTest(value: unknown,config: PushTestConfig,now?:number): TestSubscription;
