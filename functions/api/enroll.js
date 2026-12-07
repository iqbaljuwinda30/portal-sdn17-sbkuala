export async function onRequestPost({ request, env }) {
  try {
    if (env.ENROLLMENT_OPEN !== 'true') return json({ error: 'Pendaftaran perangkat sedang ditutup oleh operator.' }, 403);
    const { name, token } = await request.json();
    if (!name || !token || token !== env.ACCESS_TOKEN) return json({ error: 'Nama atau token akses tidak sesuai.' }, 401);
    const cleanName = String(name).trim().slice(0, 100);
    if (cleanName.length < 2) return json({ error: 'Nama guru minimal 2 karakter.' }, 400);
    const deviceToken = crypto.randomUUID() + crypto.randomUUID();
    const tokenHash = await sha256(deviceToken);
    const response = await fetch(`${env.SUPABASE_URL}/rest/v1/teacher_devices`, {
      method: 'POST', headers: headers(env),
      body: JSON.stringify({ teacher_name: cleanName, device_token_hash: tokenHash, active: true })
    });
    if (!response.ok) return json({ error: 'Gagal mendaftarkan perangkat. Coba lagi atau hubungi operator.' }, 500);
    return json({ name: cleanName, device_token: deviceToken });
  } catch { return json({ error: 'Terjadi kesalahan server.' }, 500); }
}
async function sha256(value) { const bytes = new TextEncoder().encode(value); const hash = await crypto.subtle.digest('SHA-256', bytes); return [...new Uint8Array(hash)].map(b => b.toString(16).padStart(2,'0')).join(''); }
function headers(env) { return { 'Content-Type':'application/json', 'apikey':env.SUPABASE_SERVICE_ROLE_KEY, 'Authorization':`Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`, 'Prefer':'return=minimal' }; }
function json(data,status=200){return new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}})}
