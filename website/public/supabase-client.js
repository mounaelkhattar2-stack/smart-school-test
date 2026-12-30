'use strict';
(() => {
  const config=window.SMART_SCHOOL_TEST_CONFIG;
  const appBase=new URL(document.querySelector('base')?.getAttribute('href')||'./',location.href).pathname;
  window.smartSchoolPath=(path='')=>`${appBase}${String(path).replace(/^\/+/, '')}`;
  const allowedUrl='https://exqhvfcgdiboilmnptvc.supabase.co';
  window.getSmartSchoolSupabase=()=>{
    if(!window.smartSchoolSupabase)throw new Error(window.smartSchoolTestConfigError||'Client Supabase TEST indisponible. Vérifiez la configuration TEST puis rechargez la page.');
    return window.smartSchoolSupabase;
  };
  if(config?.environment!=='TEST'||config?.url!==allowedUrl||!config?.publishableKey?.startsWith('sb_publishable_')||!window.supabase?.createClient){window.smartSchoolSupabase=null;window.smartSchoolTestConfigError='Client Supabase TEST indisponible : vérifiez l’URL et la clé publique du projet TEST autorisé. Aucun autre projet ne sera utilisé.';return;}
  try {
    window.smartSchoolSupabase=window.supabase.createClient(config.url,config.publishableKey,{auth:{autoRefreshToken:true,persistSession:true,detectSessionInUrl:false}});
    window.smartSchoolTestConfigError='';
  } catch {
    window.smartSchoolSupabase=null;
    window.smartSchoolTestConfigError='Le client Supabase TEST n’a pas pu être initialisé. Vérifiez le chargement de la bibliothèque Supabase et la configuration TEST.';
  }
  window.smartSchoolLoginEmail=loginId=>`id-${Array.from(new TextEncoder().encode(String(loginId).trim()),b=>b.toString(16).padStart(2,'0')).join('')}@login.smart-school-test.invalid`;
})();
