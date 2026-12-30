import fs from 'node:fs';
import path from 'node:path';
const root=process.cwd();
const source=path.join(root,'public');
const out=path.join(root,'dist');
const readEnvFile = file => {
  if (!fs.existsSync(file)) return {};
  return Object.fromEntries(fs.readFileSync(file,'utf8').split(/\r?\n/).map(line=>line.trim()).filter(line=>line && !line.startsWith('#')).map(line=>{const i=line.indexOf('=');return i>0?[line.slice(0,i).trim(),line.slice(i+1).trim().replace(/^['"]|['"]$/g,'')]:['',''];}).filter(([k])=>k));
};
const env={...readEnvFile(path.join(root,'.env')),...process.env};
const allowedRef='exqhvfcgdiboilmnptvc';
const allowedUrl=`https://${allowedRef}.supabase.co`;
const existingConfigPath=path.join(source,'supabase-config.js');
let embedded={};
try {
  const text=fs.readFileSync(existingConfigPath,'utf8');
  const match=text.match(/^\s*window\.SMART_SCHOOL_TEST_CONFIG\s*=\s*(\{[\s\S]*?\})\s*;\s*$/);
  if(match) embedded=JSON.parse(match[1]);
} catch {}
const url=env.SMART_SCHOOL_TEST_SUPABASE_URL||embedded.url||'';
const key=env.SMART_SCHOOL_TEST_SUPABASE_PUBLISHABLE_KEY||embedded.publishableKey||'';
const ref=env.SMART_SCHOOL_TEST_PROJECT_REF||allowedRef;
let parsed=null;try{parsed=new URL(url);}catch{}
const safe=Boolean(ref===allowedRef&&url===allowedUrl&&parsed?.protocol==='https:'&&parsed.hostname===`${allowedRef}.supabase.co`&&!parsed.username&&!parsed.password&&!parsed.port&&parsed.pathname==='/'&&!parsed.search&&!parsed.hash&&key);
const config=`window.SMART_SCHOOL_TEST_CONFIG=${JSON.stringify({environment:'TEST',url:safe?url:'',publishableKey:safe?key:''})};\n`;
fs.rmSync(out,{recursive:true,force:true});
fs.cpSync(source,out,{recursive:true});
fs.writeFileSync(path.join(out,'supabase-config.js'),config);
for(const [dir,file] of [['admin','admin.html'],['parent','parent.html'],['teacher','enseignant.html'],['change-password','change-password.html']]){const target=path.join(out,dir);fs.mkdirSync(target,{recursive:true});const html=fs.readFileSync(path.join(source,file),'utf8').replace('<base href="./">','<base href="../">');fs.writeFileSync(path.join(target,'index.html'),html);}
fs.writeFileSync(path.join(out,'.nojekyll'),'');
console.log(`SMART SCHOOL TEST website build complete: five routes emitted; TEST backend ${safe?'configured':'unconfigured and fail-closed'}.`);
