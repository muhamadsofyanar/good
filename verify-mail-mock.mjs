// Preloaded only by the local account tests.
import {writeFileSync} from 'node:fs';
import {join} from 'node:path';
globalThis.fetch=async (url,options)=>{
  if(url!=='https://api.mailketing.co.id/api/v2/send')throw Error('Unexpected provider');
  const message=JSON.parse(options.body);
  writeFileSync(join(process.env.DATA_DIR,'test-code'),message.content.match(/adalah (\d{6})/)[1]);
  return Response.json({success:true});
};
