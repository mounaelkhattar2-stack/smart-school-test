'use strict';
(() => {
  const config=window.SMART_SCHOOL_TEST_CONFIG;
  const appBase=new URL(document.querySelector('base')?.getAttribute('href')||'./',location.href).pathname;
  window.smartSchoolPath=(path='')=>`${appBase}${String(path).replace(/^\/+/, '')}`;
  const allowedUrl='https://exqhvfcgdiboilmnptvc.supabase.co';
  if(config?.environment!=='TEST'||config?.url!==allowedUrl||!config?.publishableKey||!window.supabase?.createClient){window.smartSchoolSupabase=null;window.smartSchoolTestConfigError='Le projet Supabase TEST requis est absent ou refusé. Aucun autre projet ne sera utilisé.';return;}
  window.smartSchoolSupabase=window.supabase.createClient(config.url,config.publishableKey,{auth:{autoRefreshToken:true,persistSession:true,detectSessionInUrl:false}});
  window.smartSchoolLoginEmail=loginId=>`id-${Array.from(new TextEncoder().encode(String(loginId).trim()),b=>b.toString(16).padStart(2,'0')).join('')}@login.smart-school-test.invalid`;
})();
