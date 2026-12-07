export async function onRequestGet({ env }) {
  try {
    const response = await fetch(`${env.SUPABASE_URL}/rest/v1/portal_settings?key=eq.server_active&select=value`, {
      headers: { 'apikey': env.SUPABASE_SERVICE_ROLE_KEY, 'Authorization': `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}` }
    });
    if (!response.ok) return json({ active: false });
    const rows = await response.json();
    return json({ active: rows[0]?.value === 'true' });
  } catch { return json({ active: false }); }
}
function json(data){return new Response(JSON.stringify(data),{headers:{'Content-Type':'application/json','Cache-Control':'no-store'}})}
