
export async function onRequestPost({ request, env }) {
  try {
    const { device_token } = await request.json();

    if (!device_token) {
      return json({ error: 'Perangkat belum terdaftar.' }, 401);
    }

    const hash = await sha256(device_token);

    const lookup = await fetch(
      `${env.SUPABASE_URL}/rest/v1/teacher_devices?device_token_hash=eq.${hash}&active=eq.true&select=id,teacher_name`,
      { headers: authHeaders(env) }
    );

    if (!lookup.ok) {
      return json({ error: 'Tidak dapat memeriksa perangkat.' }, 500);
    }

    const rows = await lookup.json();

    if (!rows.length) {
      return json({
        error: 'Akses perangkat tidak ditemukan. Hubungi operator.'
      }, 401);
    }

    const device = rows[0];

    // Simpan permintaan guru
    const insert = await fetch(
      `${env.SUPABASE_URL}/rest/v1/access_requests`,
      {
        method: 'POST',
        headers: {
          ...authHeaders(env),
          Prefer: 'return=minimal'
        },
        body: JSON.stringify({
          teacher_device_id: device.id,
          teacher_name: device.teacher_name,
          status: 'menunggu'
        })
      }
    );

    if (!insert.ok) {
      return json({
        error: 'Permintaan gagal disimpan.'
      }, 500);
    }

    // Diagnostik pengiriman notifikasi
    let notification;

    try {
      notification = await sendOperatorNotification(
        env,
        device.teacher_name
      );
    } catch (error) {
      console.error('PUSH ERROR:', error.message);

      notification = {
        status: 'failed',
        details: error.message
      };
    }

    return json({
      ok: true,
      message: 'Permintaan berhasil disimpan.',
      notification
    });

  } catch (error) {
    console.error('REQUEST ERROR:', error.message);

    return json({
      error: 'Terjadi kesalahan server.'
    }, 500);
  }
}

async function sendOperatorNotification(env, teacherName) {
  if (!env.FIREBASE_SERVICE_ACCOUNT) {
    return {
      status: 'failed',
      details: 'FIREBASE_SERVICE_ACCOUNT belum dikonfigurasi.'
    };
  }

  let account;

  try {
    account = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT);
  } catch {
    return {
      status: 'failed',
      details: 'Format FIREBASE_SERVICE_ACCOUNT tidak valid.'
    };
  }

  if (!account.project_id || !account.client_email || !account.private_key) {
    return {
      status: 'failed',
      details: 'Data service account Firebase tidak lengkap.'
    };
  }

  const accessToken = await getFirebaseAccessToken(account);

  const tokensResponse = await fetch(
    `${env.SUPABASE_URL}/rest/v1/operator_push_tokens?active=eq.true&select=fcm_token`,
    { headers: authHeaders(env) }
  );

  if (!tokensResponse.ok) {
    return {
      status: 'failed',
      details: 'Gagal mengambil token HP operator dari Supabase.'
    };
  }

  const tokens = await tokensResponse.json();

  if (!tokens.length) {
    return {
      status: 'no_operator_token',
      total: 0,
      details: 'Belum ada token HP operator yang aktif.'
    };
  }

  const url =
    `https://fcm.googleapis.com/v1/projects/${account.project_id}/messages:send`;

  let sent = 0;
  let failed = 0;
  const errors = [];

  for (const item of tokens) {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        message: {
          token: item.fcm_token,
          notification: {
            title: 'Permintaan aktivasi e-Rapor',
            body: `${teacherName} meminta laptop operator dihidupkan.`
          },
          webpush: {
            fcmOptions: {
              link: 'https://portal-sdn17-sbkuala.pages.dev/#operator'
            }
          }
        }
      })
    });

    if (response.ok) {
      sent++;
    } else {
      failed++;

      let detail = 'FCM menolak pengiriman.';

      try {
        const result = await response.json();
        detail = result.error?.message || detail;
      } catch {}

      errors.push(detail);
      console.error('FCM ERROR:', detail);
    }
  }

  return {
    status: failed === 0 ? 'sent' : sent > 0 ? 'partial' : 'failed',
    total: tokens.length,
    sent,
    failed,
    details: errors
  };
}

async function getFirebaseAccessToken(account) {
  const now = Math.floor(Date.now() / 1000);

  const header = {
    alg: 'RS256',
    typ: 'JWT'
  };

  const claims = {
    iss: account.client_email,
    scope: 'https://www.googleapis.com/auth/firebase.messaging',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600
  };

  const unsignedToken =
    `${base64url(JSON.stringify(header))}.${base64url(JSON.stringify(claims))}`;

  const privateKey = account.private_key.replace(/\\n/g, '\n');

  const pem = privateKey
    .replace('-----BEGIN PRIVATE KEY-----', '')
    .replace('-----END PRIVATE KEY-----', '')
    .replace(/\s/g, '');

  const binary = Uint8Array.from(
    atob(pem),
    char => char.charCodeAt(0)
  );

  const key = await crypto.subtle.importKey(
    'pkcs8',
    binary.buffer,
    {
      name: 'RSASSA-PKCS1-v1_5',
      hash: 'SHA-256'
    },
    false,
    ['sign']
  );

  const signature = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    key,
    new TextEncoder().encode(unsignedToken)
  );

  const assertion =
    `${unsignedToken}.${base64urlBytes(new Uint8Array(signature))}`;

  const response = await fetch(
    'https://oauth2.googleapis.com/token',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion
      })
    }
  );

  const result = await response.json();

  if (!response.ok || !result.access_token) {
    throw new Error(
      result.error_description || result.error || 'Gagal mendapatkan akses Firebase.'
    );
  }

  return result.access_token;
}

function base64url(value) {
  return base64urlBytes(new TextEncoder().encode(value));
}

function base64urlBytes(bytes) {
  let binary = '';

  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }

  return btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

async function sha256(value) {
  const bytes = new TextEncoder().encode(value);
  const hash = await crypto.subtle.digest('SHA-256', bytes);

  return [...new Uint8Array(hash)]
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

function authHeaders(env) {
  return {
    apikey: env.SUPABASE_SERVICE_ROLE_KEY,
    Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
    'Content-Type': 'application/json'
  };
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
