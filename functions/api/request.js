export async function onRequestPost({ request, env }) {
  try {
    const { device_token } = await request.json();
    if (!device_token) return json({ error: 'Perangkat belum terdaftar.' }, 401);
    const hash = await sha256(device_token);
    const lookup = await fetch(`${env.SUPABASE_URL}/rest/v1/teacher_devices?device_token_hash=eq.${hash}&active=eq.true&select=id,teacher_name`, { headers: authHeaders(env) });
    if (!lookup.ok) return json({ error: 'Tidak dapat memeriksa perangkat.' }, 500);
    const rows = await lookup.json();
    if (!rows.length) return json({ error: 'Akses perangkat tidak ditemukan. Hubungi operator.' }, 401);
    const device = rows[0];
    const insert = await fetch(`${env.SUPABASE_URL}/rest/v1/access_requests`, { method:'POST', headers:{...authHeaders(env),'Prefer':'return=minimal'}, body:JSON.stringify({ teacher_device_id:device.id, teacher_name:device.teacher_name, status:'menunggu' }) });
    if (!insert.ok) return json({ error: 'Permintaan gagal disimpan. Silakan coba lagi.' }, 500);
    return json({ ok:true });
  } catch { return json({ error: 'Terjadi kesalahan server.' }, 500); }
}
async function sha256(value){const bytes=new TextEncoder().encode(value);const hash=await crypto.subtle.digest('SHA-256',bytes);return [...new Uint8Array(hash)].map(b=>b.toString(16).padStart(2,'0')).join('')}
function authHeaders(env){return {'apikey':env.SUPABASE_SERVICE_ROLE_KEY,'Authorization':`Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,'Content-Type':'application/json'}}
function json(data,status=200){return new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}})}
