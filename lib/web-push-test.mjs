import { createECDH, createHmac, timingSafeEqual } from 'node:crypto';
export function pushTestConfig(env) {
  if (env.WEB_PUSH_TEST_ENABLED !== 'true') throw new Error('Web Push test is disabled.');
  const publicKey=env.NEXT_PUBLIC_VAPID_PUBLIC_KEY, privateKey=env.VAPID_PRIVATE_KEY, subject=env.VAPID_SUBJECT;
  const decode=(value,size)=>{ if(typeof value!=='string'||!/^[A-Za-z0-9_-]+$/.test(value))throw new Error();const bytes=Buffer.from(value,'base64url');if(bytes.length!==size||bytes.toString('base64url')!==value)throw new Error();return bytes; };
  try { const pub=decode(publicKey,65),ec=createECDH('prime256v1');ec.setPrivateKey(decode(privateKey,32));if(pub[0]!==4||!timingSafeEqual(pub,ec.getPublicKey())||!/^mailto:[^\s@?]+@[^\s@?]+\.[^\s@?]+$/.test(subject||''))throw new Error(); }
  catch { throw new Error('Web Push configuration is invalid.'); }
  return {publicKey,privateKey,subject};
}
export function validatePushSubscription(value) {
  if(!value||typeof value!=='object')throw new Error('Invalid subscription.');
  const {endpoint,keys}=value;
  try { const url=new URL(endpoint);if(url.protocol!=='https:'||url.hostname!=='web.push.apple.com'||url.port||url.username||url.password||url.hash||typeof endpoint!=='string'||endpoint.length>2048)throw new Error(); }
  catch { throw new Error('This capability test accepts Apple Web Push subscriptions only.'); }
  const valid=(v,size)=>typeof v==='string'&&/^[A-Za-z0-9_-]+$/.test(v)&&Buffer.from(v,'base64url').length===size&&Buffer.from(v,'base64url').toString('base64url')===v;
  if(!keys||!valid(keys.p256dh,65)||Buffer.from(keys.p256dh,'base64url')[0]!==4||!valid(keys.auth,16))throw new Error('Invalid subscription keys.');
  return {endpoint,keys:{p256dh:keys.p256dh,auth:keys.auth}};
}
function sign(payload,privateKey) { return createHmac('sha256',privateKey).update('care-companion-push-test-v1\n'+JSON.stringify(payload)).digest('base64url'); }
export function exportPushTest(subscription,config,now=Date.now()) {
  const payload={version:1,subscription:validatePushSubscription(subscription),publicKey:config.publicKey,expiresAt:now+10*60*1000};
  return {...payload,signature:sign(payload,config.privateKey)};
}
export function verifyPushTest(value,config,now=Date.now()) {
  const payload={version:value?.version,subscription:validatePushSubscription(value?.subscription),publicKey:value?.publicKey,expiresAt:value?.expiresAt};
  if(payload.version!==1||payload.publicKey!==config.publicKey||!Number.isSafeInteger(payload.expiresAt)||payload.expiresAt<=now||payload.expiresAt>now+10*60*1000||typeof value?.signature!=='string')throw new Error('Test export expired or invalid. Export again from the paired parent app.');
  const expected=Buffer.from(sign(payload,config.privateKey),'base64url'),actual=Buffer.from(value.signature,'base64url');
  if(actual.length!==expected.length||!timingSafeEqual(expected,actual))throw new Error('Test export signature is invalid.');
  return payload.subscription;
}
