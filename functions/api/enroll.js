
export async function onRequestPost({ request, env }) {
  try {
    const { name, token } = await request.json();

    if (!name || !token) {
      return json({ error: 'Nama dan token wajib diisi.' }, 400);
    }

    const cleanName = String(name).trim().slice(0, 100);

    if (cleanName.length < 2) {
      return json({ error: 'Nama guru minimal 2 karakter.' }, 400);
    }

    // Ambil pengaturan dari Supabase
    const settingsResponse = await fetch(
      `${env.SUPABASE_URL}/rest/v1/portal_settings?key=in.(access_token,server_active)&select=key,value`,
      {
        headers: {
          apikey: env.SUPABASE_SERVICE_ROLE_KEY,
          Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`
        }
      }
    );

    if (!settingsResponse.ok) {
      return json({ error: 'Gagal membaca pengaturan server.' }, 500);
    }

    const settings = await settingsResponse.json();

    const accessToken = settings.find(
      item => item.key === 'access_token'
    )?.value;

    const submittedToken = String(token).trim();
const savedToken = String(accessToken ?? '').trim();

if (!savedToken || submittedToken !== savedToken) {
  return json({
    error: 'Nama atau token akses tidak sesuai.'
  }, 401);
}

   const submittedToken = String(token).trim();
const savedToken = String(accessToken ?? '').trim();

if (!savedToken || submittedToken !== savedToken) {
  return json({
    error: 'Nama atau token akses tidak sesuai.'
  }, 401);
}

    // Buat token perangkat
    const deviceToken =
      crypto.randomUUID() + crypto.randomUUID();

    const tokenHash = await sha256(deviceToken);

    const response = await fetch(
      `${env.SUPABASE_URL}/rest/v1/teacher_devices`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: env.SUPABASE_SERVICE_ROLE_KEY,
          Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
          Prefer: 'return=minimal'
        },
        body: JSON.stringify({
          teacher_name: cleanName,
          device_token_hash: tokenHash,
          active: true
        })
      }
    );

   if (!response.ok) {
  const errorDetail = await response.text();
  console.error('SUPABASE INSERT ERROR:', response.status, errorDetail);

  return json({
    error: 'Gagal menyimpan perangkat.',
    status: response.status,
    detail: errorDetail
  }, 500);
}

    return json({
      name: cleanName,
      device_token: deviceToken
    });

  } catch (error) {
    return json({
      error: 'Terjadi kesalahan server.'
    }, 500);
  }
}

async function sha256(value) {
  const bytes = new TextEncoder().encode(value);
  const hash = await crypto.subtle.digest('SHA-256', bytes);

  return [...new Uint8Array(hash)]
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store'
    }
  });
}
