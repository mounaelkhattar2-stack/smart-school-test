import { createClient } from 'npm:@supabase/supabase-js@2.119.0';

const expectedRef = 'exqhvfcgdiboilmnptvc';
const expectedUrl = `https://${expectedRef}.supabase.co`;
const url = Deno.env.get('SUPABASE_URL') || '';
const testMode = Deno.env.get('SMART_SCHOOL_TEST_MODE') === 'true';
const publicKey = Deno.env.get('SUPABASE_ANON_KEY') || '';
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';

function exactTestProject(): boolean {
  if (!testMode || url !== expectedUrl) return false;
  try {
    const parsed = new URL(url);
    const projectRef = parsed.hostname.endsWith('.supabase.co')
      ? parsed.hostname.slice(0, -'.supabase.co'.length) : '';
    return parsed.protocol === 'https:' && projectRef === expectedRef && parsed.hostname === `${expectedRef}.supabase.co` &&
      !parsed.username && !parsed.password && !parsed.port && !parsed.pathname.replace(/^\/$/, '') &&
      !parsed.search && !parsed.hash;
  } catch { return false; }
}

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
  'Cache-Control': 'no-store',
};
const response = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers });

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (request.method !== 'POST') return response(405, { error: 'POST_REQUIRED' });
  if (!exactTestProject() || !publicKey || !serviceKey) return response(503, { error: 'TEST_BACKEND_NOT_CONFIGURED' });
  if (!(request.headers.get('content-type') || '').toLowerCase().startsWith('application/json')) {
    return response(415, { error: 'JSON_REQUIRED' });
  }
  const authorization = request.headers.get('authorization') || '';
  if (!/^Bearer [^\s]+$/.test(authorization) || authorization.length > 8192) {
    return response(401, { error: 'AUTH_REQUIRED' });
  }

  let body: Record<string, unknown>;
  try {
    const parsed = await request.json();
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error();
    body = parsed as Record<string, unknown>;
  } catch { return response(400, { error: 'INVALID_BODY' }); }
  const action = body.action;
  if ((action === 'authorize_yasser' && Object.keys(body).some(key => key !== 'action')) ||
      (action === 'reset_demo' && (body.confirmed !== true || Object.keys(body).some(key => !['action', 'confirmed'].includes(key)))) ||
      (action !== 'authorize_yasser' && action !== 'reset_demo')) {
    return response(400, { error: 'INVALID_ACTION' });
  }

  try {
    const options = { auth: { persistSession: false, autoRefreshToken: false } };
    const caller = createClient(url, publicKey, options);
    const { data: { user }, error: authError } = await caller.auth.getUser(authorization.slice(7));
    if (authError || !user) return response(401, { error: 'INVALID_SESSION' });

    const admin = createClient(url, serviceKey, options);
    const { data: profile, error: profileError } = await admin.from('profiles')
      .select('role,status').eq('id', user.id).maybeSingle();
    if (profileError) return response(503, { error: 'ROLE_LOOKUP_UNAVAILABLE' });
    if (profile?.role !== 'DIRECTION' || profile.status !== 'ACTIVE') return response(403, { error: 'DIRECTION_REQUIRED' });

    const { data, error } = action === 'authorize_yasser'
      ? await admin.rpc('service_authorize_video_demo_entry', { p_actor_user_id: user.id })
      : await admin.rpc('service_reset_video_demo', { p_actor_user_id: user.id, p_confirmed: true });
    if (error || !data) return response(error?.code === '42501' ? 403 : 409, { error: 'DEMO_ACTION_REJECTED' });
    return response(200, { ok: true, action, result: data });
  } catch { return response(503, { error: 'SERVICE_UNAVAILABLE' }); }
});
