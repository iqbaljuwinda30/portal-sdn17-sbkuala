/* Konfigurasi publik Supabase. Isi setelah membuat project Supabase. */
const SUPABASE_URL = 'https://bnriwonlgpndrojwiann.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_kmCj2u3z5ZKqq_Ko4FWUIA_ac1iOSIB';
const configured = SUPABASE_URL.startsWith('https://') && !SUPABASE_URL.includes('ISI_') && !SUPABASE_ANON_KEY.includes('ISI_');
const db = configured && window.supabase ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;
const $ = (id) => document.getElementById(id);
const toast = (message) => { const el=$('toast'); el.textContent=message; el.classList.add('show'); setTimeout(()=>el.classList.remove('show'),3200); };
$('year').textContent = new Date().getFullYear();
$('menuToggle').addEventListener('click',()=> $('mainNav').classList.toggle('open'));
document.querySelectorAll('#mainNav a').forEach(a=>a.addEventListener('click',()=> $('mainNav').classList.remove('open')));
const deviceKey='sdn17_teacher_device_v1';
let device = null;
try { device = JSON.parse(localStorage.getItem(deviceKey) || 'null'); } catch {}
function showDevice(){ $('enrollPanel').classList.toggle('hidden',!!device); $('requestPanel').classList.toggle('hidden',!device); if(device) $('registeredAs').textContent=`Perangkat terdaftar atas nama ${device.name}.`; }
showDevice();
if(!configured){ $('enrollMessage').textContent='Portal sedang tahap pemasangan. Konfigurasi Supabase perlu diisi sebelum layanan diaktifkan.'; $('requestMessage').textContent='Layanan akan aktif setelah konfigurasi database selesai.'; $('loginMessage').textContent='Supabase belum dikonfigurasi. Ikuti PETUNJUK-PENYIAPAN.md.'; }
async function api(path, body) {
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });

  const data = await res.json().catch(() => ({
    error: 'Respons server tidak valid'
  }));

  if (!res.ok) {
    throw new Error(
      `${data.error || 'Permintaan gagal'} | Status: ${data.status || res.status} | Detail: ${data.detail || '-'}`
    );
  }

  return data;
}
$('enrollBtn').addEventListener('click',async()=>{ if(!configured)return toast('Layanan belum dikonfigurasi operator.'); const name=$('teacherName').value.trim(), token=$('accessToken').value.trim(); if(!name||!token)return toast('Isi nama guru dan token akses.'); $('enrollBtn').disabled=true; try{const result=await api('/api/enroll',{name,token}); device={name:result.name,device_token:result.device_token}; localStorage.setItem(deviceKey,JSON.stringify(device)); showDevice(); toast('Perangkat berhasil diaktifkan.');}catch(e){$('enrollMessage').textContent=e.message;toast(e.message);}finally{$('enrollBtn').disabled=false;}});
$('requestBtn').addEventListener('click',async()=>{if(!configured||!device)return toast('Perangkat belum terdaftar.');$('requestBtn').disabled=true;try{await api('/api/request',{device_token:device.device_token});$('requestMessage').textContent='Permintaan terkirim. Silakan tunggu konfirmasi operator.';toast('Permintaan berhasil dikirim ke operator.');}catch(e){$('requestMessage').textContent=e.message;toast(e.message);}finally{$('requestBtn').disabled=false;}});
let operatorUser=null, realtimeChannel=null;
async function refreshRequests(){if(!db||!operatorUser)return;const {data,error}=await db.from('access_requests').select('id,teacher_name,created_at,status').order('created_at',{ascending:false}).limit(50);if(error){$('requestsList').innerHTML='<p class="muted">Tidak dapat memuat permintaan. Periksa hak akses operator.</p>';return;}if(!data.length){$('requestsList').innerHTML='<p class="muted">Belum ada permintaan akses.</p>';return;} $('requestsList').innerHTML=data.map(r=>`<div class="request-item"><div><b>${escapeHtml(r.teacher_name)}</b><small>${new Date(r.created_at).toLocaleString('id-ID')} · ${escapeHtml(r.status)}</small></div>${r.status==='menunggu'?`<button class="btn btn-primary" data-done="${r.id}">Tandai selesai</button>`:''}</div>`).join('');document.querySelectorAll('[data-done]').forEach(b=>b.addEventListener('click',()=>completeRequest(b.dataset.done)));}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
async function setServer(active){
  const {error}=await db.from('portal_settings').upsert({
    key:'server_active',
    value:active?'true':'false',
    updated_at:new Date().toISOString()
  });

  if(error)return toast(error.message);

  $('adminServerStatus').textContent=active?'Laptop aktif':'Belum aktif';
  updateServerDisplay(active);
  toast('Status server diperbarui.');
}

function updateServerDisplay(active){
  $('serverStatus').textContent=active
    ?'Laptop operator sudah aktif'
    :'Laptop operator belum aktif';

  $('serverNote').textContent=active
    ?'Laptop siap digunakan. Klik tombol Buka e-Rapor.'
    :'Silakan kirim permintaan kepada operator.';

  $('serverDot').style.background=active?'#1aaf70':'#e4a12c';

  const openBtn=$('openEraporBtn');
  if(openBtn) openBtn.classList.toggle('hidden',!active);
}
async function completeRequest(id){const {error}=await db.from('access_requests').update({status:'diproses_selesai'}).eq('id',id);if(error)return toast(error.message);toast('Permintaan ditandai selesai.');refreshRequests();}
$('loginBtn').addEventListener('click',async()=>{if(!db)return toast('Supabase belum dikonfigurasi.');const email=$('operatorEmail').value.trim(),password=$('operatorPassword').value;if(!email||!password)return toast('Isi email dan password.');const {data,error}=await db.auth.signInWithPassword({email,password});if(error)return toast(error.message);operatorUser=data.user;const {data:allowed,error:checkError}=await db.from('operator_users').select('user_id').eq('user_id',operatorUser.id).maybeSingle();if(checkError||!allowed){await db.auth.signOut();operatorUser=null;return toast('Akun ini belum diberi hak operator.');}$('operatorLogin').classList.add('hidden');$('operatorDashboard').classList.remove('hidden');$('operatorWelcome').textContent=operatorUser.email;await refreshRequests();const {data:setting}=await db.from('portal_settings').select('value').eq('key','server_active').maybeSingle();const active=setting?.value==='true';$('adminServerStatus').textContent=active?'Laptop aktif':'Belum aktif';$('serverStatus').textContent=active?'Laptop operator sudah aktif':'Laptop operator belum aktif';$('serverDot').style.background=active?'#1aaf70':'#e4a12c';realtimeChannel=db.channel('operator-requests').on('postgres_changes',{event:'*',schema:'public',table:'access_requests'},refreshRequests).subscribe();});
$('logoutBtn').addEventListener('click',async()=>{if(realtimeChannel)await db.removeChannel(realtimeChannel);await db.auth.signOut();operatorUser=null;$('operatorDashboard').classList.add('hidden');$('operatorLogin').classList.remove('hidden');});
$('serverOnBtn').addEventListener('click',()=>setServer(true));$('serverOffBtn').addEventListener('click',()=>setServer(false));

async function refreshPublicStatus(){
  try{
    const r=await fetch('/api/status',{cache:'no-store'});
    if(!r.ok)return;

    const s=await r.json();
    updateServerDisplay(s.active===true);
  }catch{}
}

refreshPublicStatus();
setInterval(refreshPublicStatus,20000);
refreshPublicStatus();setInterval(refreshPublicStatus,20000);

// =====================================
// FIREBASE PUSH NOTIFICATION - OPERATOR
// =====================================

const firebaseConfig = {
  apiKey: "AIzaSyC-IIyMHkRTr-oy3EK1GyIoblMXok0unbI",
  authDomain: "portal-sdn-17-sb-kuala.firebaseapp.com",
  projectId: "portal-sdn-17-sb-kuala",
  storageBucket: "portal-sdn-17-sb-kuala.firebasestorage.app",
  messagingSenderId: "691876333564",
  appId: "1:691876333564:web:25d263095a92815c929479"
};

const VAPID_KEY = "BEDAFr_xZIgnFCPrC8RnJzh9Dn4uOHrSNRugVzm9ZgTc1sMRLMZYpDhQr3ctxqqMyVUMoukNtpyh8KANAJNWpl0";

async function enableOperatorPush() {
  const button = $('enablePushBtn');
  const status = $('pushStatus');

  if (!operatorUser || !db) {
    toast('Silakan login sebagai operator terlebih dahulu.');
    return;
  }

  if (!('Notification' in window) || !('serviceWorker' in navigator)) {
    toast('Browser ini belum mendukung notifikasi web.');
    return;
  }

  if (!window.firebase || !firebase.messaging) {
    toast('SDK Firebase belum dimuat. Periksa index.html.');
    return;
  }

  button.disabled = true;
  status.textContent = 'Mengaktifkan notifikasi...';

  try {
    if (!firebase.apps.length) {
      firebase.initializeApp(firebaseConfig);
    }

    const permission = await Notification.requestPermission();

    if (permission !== 'granted') {
      throw new Error('Izin notifikasi belum diberikan.');
    }

    const registration = await navigator.serviceWorker.register(
      '/firebase-messaging-sw.js'
    );

    const messaging = firebase.messaging();
    if (!window.foregroundPushRegistered) {
  window.foregroundPushRegistered = true;

  messaging.onMessage(async (payload) => {
    const title = payload.notification?.title ||
      'Permintaan aktivasi e-Rapor';

    const body = payload.notification?.body ||
      'Ada permintaan aktivasi e-Rapor.';

    await registration.showNotification(title, {
      body,
      icon: '/favicon.ico',
      tag: 'erapor-request'
    });
  });
}

    const token = await messaging.getToken({
      vapidKey: VAPID_KEY,
      serviceWorkerRegistration: registration
    });

    if (!token) {
      throw new Error('Token notifikasi belum berhasil dibuat.');
    }

    const { error } = await db
      .from('operator_push_tokens')
      .upsert({
        user_id: operatorUser.id,
        fcm_token: token,
        active: true,
        updated_at: new Date().toISOString()
      }, { onConflict: 'fcm_token' });

    if (error) throw error;

    status.textContent = 'Notifikasi HP berhasil diaktifkan.';
    toast('HP operator berhasil didaftarkan!');

  } catch (error) {
    status.textContent = 'Notifikasi belum aktif.';
    toast(error.message || 'Gagal mengaktifkan notifikasi.');
  } finally {
    button.disabled = false;
  }
}

$('enablePushBtn').addEventListener('click', enableOperatorPush);
