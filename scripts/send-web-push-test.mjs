import fs from 'node:fs/promises';
import { loadEnvConfig } from '@next/env';
import webpush from 'web-push';
import { pushTestConfig,verifyPushTest } from '../lib/web-push-test.mjs';
loadEnvConfig(process.cwd(),false,{info(){},error(){}});
async function main() {
  const file=process.argv[2];if(!file?.endsWith('.web-push-test.json')||process.argv.length!==3)throw new Error('Usage: node scripts/send-web-push-test.mjs <private-file.web-push-test.json>');
  const config=pushTestConfig(process.env);
  const stat=await fs.stat(file);if(stat.size>8192||!stat.isFile())throw new Error('Invalid test export file.');
  if((stat.mode&0o077)!==0)throw new Error('Restrict the private file permissions to 600 before sending.');
  const receipt=JSON.parse(await fs.readFile(file,'utf8'));verifyPushTest(receipt,config);
  console.log('Validated private test export. Close the iPhone app; sending in 10 seconds.');
  await new Promise(resolve=>setTimeout(resolve,10000));
  const subscription=verifyPushTest(receipt,config);
  const marker=await fs.open(file+'.used','wx',0o600);await marker.writeFile('Test dispatch attempted. Do not reuse this export.\n');await marker.close();
  try {
    await webpush.sendNotification(subscription,JSON.stringify({type:'capability-test'}),{TTL:60,timeout:10000,topic:'care-companion-test',vapidDetails:{subject:config.subject,publicKey:config.publicKey,privateKey:config.privateKey}});
    console.log('Push service accepted the test. Phone delivery still requires manual verification. Delete the export and marker when finished.');
  }catch(error){console.error('Test send failed or its result is uncertain'+(Number.isInteger(error?.statusCode)?` (HTTP ${error.statusCode})`:'')+'. No automatic retry. Export a new file only if another test is needed.');process.exitCode=1;}
}
main().catch(()=>{console.error('Could not run the test. Check configuration, signed export expiry, private file permissions, and that this export has not already been used. No secret details were logged.');process.exitCode=1;});
