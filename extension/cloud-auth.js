/* Only public Supabase configuration lives here. Never add provider/admin secrets. */
(function (root) {
  'use strict';
  const PROJECT = 'https://ydhnzqeornndahprhbdl.supabase.co';
  const PUBLIC_KEY = 'sb_publishable_Or1ke73BDFfKuDJjalzlkg_9hWciNie';
  const SESSION = 'scoutCloudSession';
  const messages = {
    LOGIN_REQUIRED:'Sesi tidak tersedia atau kedaluwarsa. Silakan login lagi.',
    USER_NOT_ALLOWED:'Login dikenali, tetapi akun belum diizinkan memakai SS Price Scout.',
    ORIGIN_DENIED:'Asal ekstensi belum diizinkan pada backend. Jangan ubah pengaturan keamanan Chrome.',
    AUTH_FAILED:'Login gagal. Periksa email/password atau status akun Anda.',
    NETWORK_UNAVAILABLE:'Koneksi gagal atau melewati batas waktu. Tidak ada percobaan ulang otomatis.',
    SESSION_UNAVAILABLE:'Penyimpanan sesi Chrome tidak tersedia. Login dihentikan.',
    AI_NOT_CONFIGURED:'Konfigurasi provider di backend belum tersedia. Analisis tetap nonaktif.',
    BUDGET_UNAVAILABLE:'Status pengaman database belum tersedia. Analisis tetap nonaktif.',
    PROVIDER_UNAVAILABLE:'Pemeriksaan katalog Groq gagal. Ini belum membuktikan masalah login, kunci, atau kuota.',
    PROVIDER_AUTH_REJECTED:'Groq menolak autentikasi request katalog. Penyebab kredensial belum dipastikan.',
    PROVIDER_ACCESS_DENIED:'Groq menolak akses katalog. Izin atau kebijakan provider perlu diperiksa.',
    PROVIDER_RATE_LIMITED:'Groq membatasi request katalog (429). Ini bukan bukti saldo kuota analisis habis.',
    PROVIDER_QUOTA_REACHED:'Backend menerima respons pembatasan provider. Jenis batas belum dapat dipastikan.',
    PROVIDER_TIMEOUT:'Koneksi katalog Groq melewati batas waktu. Tidak ada retry otomatis.',
    PROVIDER_CONNECTION_FAILED:'Backend gagal menjangkau katalog Groq. Penyebab jaringan belum dipastikan.',
    INVALID_PROVIDER_CATALOG:'Respons katalog Groq tidak sesuai format yang diharapkan.',
    ANALYSIS_STOPPED:'Backend menghentikan pemeriksaan karena kesalahan yang belum terklasifikasi.',
    BACKEND_UNAVAILABLE:'Pemeriksaan backend gagal. Penyebab sesi, izin, konfigurasi, dan provider perlu dibedakan.'
  };
  class AuthError extends Error {
    constructor(code,details={}) {
      const known=Object.hasOwn(messages,code)?code:'BACKEND_UNAVAILABLE';
      const http=Number.isInteger(details.httpStatus)&&details.httpStatus>=100&&details.httpStatus<=599?details.httpStatus:null;
      const provider=Number.isInteger(details.providerHttpStatus)&&details.providerHttpStatus>=100&&details.providerHttpStatus<=599?details.providerHttpStatus:null;
      super((messages[known]||messages.BACKEND_UNAVAILABLE)+(http?` [HTTP backend ${http}; kode ${known}${provider?`; HTTP Groq ${provider}`:''}]`:''));
      this.code=known;this.httpStatus=http;this.providerHttpStatus=provider;
    }
  }
  function createClient({fetch:send, storage, now=Date.now}) {
    const ready=async()=>{
      if(!storage?.setAccessLevel)throw new AuthError('SESSION_UNAVAILABLE');
      await storage.setAccessLevel({accessLevel:'TRUSTED_CONTEXTS'});
    };
    const request=async(path,options)=>{
      try { return await send(PROJECT+path,{...options,cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(15000)}); }
      catch { throw new AuthError('NETWORK_UNAVAILABLE'); }
    };
    const signOut=async()=>{await ready();await storage.remove(SESSION);};
    const signIn=async(email,password)=>{
      await signOut();
      if(typeof email!=='string'||!email.trim()||typeof password!=='string'||!password)throw new AuthError('AUTH_FAILED');
      const response=await request('/auth/v1/token?grant_type=password',{method:'POST',headers:{apikey:PUBLIC_KEY,'Content-Type':'application/json'},body:JSON.stringify({email:email.trim(),password})});
      // Never display an upstream body: it may contain tokens or sensitive details.
      if(!response.ok)throw new AuthError('AUTH_FAILED');
      let data;try{data=await response.json();}catch{throw new AuthError('AUTH_FAILED');}
      if(!data.user?.email_confirmed_at||typeof data.access_token!=='string'||!Number.isFinite(data.expires_in)||data.expires_in<=0)throw new AuthError('AUTH_FAILED');
      const expiresAt=now()+Math.min(data.expires_in,3600)*1000;
      // No password, refresh token, email or profile in storage.local/sync or scoutState.
      await storage.set({[SESSION]:{accessToken:data.access_token,expiresAt}});
    };
    const check=async()=>{
      await ready();
      const session=(await storage.get(SESSION))[SESSION];
      if(!session?.accessToken||!Number.isFinite(session.expiresAt)||session.expiresAt<=now()+15000){await storage.remove(SESSION);throw new AuthError('LOGIN_REQUIRED');}
      // Deliberately invalid analysis payload: auth and membership run first, but
      // this request can NEVER reserve tokens or invoke a provider, even if enabled.
      const response=await request('/functions/v1/scout-ai',{method:'POST',headers:{apikey:PUBLIC_KEY,Authorization:`Bearer ${session.accessToken}`,'Content-Type':'application/json'},body:'{}'});
      let data;try{data=await response.json();}catch{throw new AuthError('BACKEND_UNAVAILABLE');}
      if((response.status===503&&data.code==='AI_NOT_CONFIGURED')||(response.status===400&&data.code==='CONSENT_REQUIRED'))return {authenticated:true,analysisAvailable:false,configurationEnabled:data.code==='CONSENT_REQUIRED'};
      if(response.status===401){await storage.remove(SESSION);throw new AuthError('LOGIN_REQUIRED');}
      throw new AuthError(['USER_NOT_ALLOWED','ORIGIN_DENIED'].includes(data.code)?data.code:'BACKEND_UNAVAILABLE');
    };
    const diagnostic=async(type)=>{
      if(!['status','provider-check'].includes(type))throw new AuthError('BACKEND_UNAVAILABLE');
      await ready();
      const session=(await storage.get(SESSION))[SESSION];
      if(!session?.accessToken||!Number.isFinite(session.expiresAt)||session.expiresAt<=now()+15000){await storage.remove(SESSION);throw new AuthError('LOGIN_REQUIRED');}
      const response=await request('/functions/v1/scout-ai/'+type,{method:'GET',headers:{apikey:PUBLIC_KEY,Authorization:`Bearer ${session.accessToken}`}});
      if(response.status===401){await storage.remove(SESSION);throw new AuthError('LOGIN_REQUIRED',{httpStatus:401});}
      let data;try{data=await response.json();}catch{throw new AuthError('BACKEND_UNAVAILABLE');}
      if(!response.ok||data?.ok!==true)throw new AuthError(data?.code,{httpStatus:response.status,providerHttpStatus:data?.providerHttpStatus});
      return data;
    };
    return {signIn,check,signOut,diagnostic};
  }
  if(typeof module!=='undefined')module.exports={createClient,AuthError};
  if(!root.document)return;
  const $=id=>document.getElementById(id);
  const client=createClient({fetch:root.fetch.bind(root),storage:root.chrome?.storage?.session});
  let busy=false;
  const status=$('cloudStatus');
  const run=async(action)=>{
    if(busy)return;busy=true;
    for(const id of ['cloudLogin','cloudCheck','cloudLogout','cloudQuota','cloudProvider'])$(id).disabled=true;
    try{await action();}catch(error){status.textContent=error instanceof AuthError?error.message:messages.BACKEND_UNAVAILABLE;}
    finally{busy=false;for(const id of ['cloudLogin','cloudCheck','cloudLogout','cloudQuota','cloudProvider'])$(id).disabled=false;}
  };
  const showCheck=async()=>{
    status.textContent='Memeriksa login dan izin akun, tanpa inferensi…';
    await client.check();
    status.textContent='Login dan izin backend terverifikasi. Analisis AI belum tersedia pada tahap ini; kesiapan kuota belum diverifikasi.';
  };
  $('cloudForm').addEventListener('submit',event=>{
    event.preventDefault();
    const email=$('cloudEmail').value,password=$('cloudPassword').value;
    $('cloudPassword').value='';
    run(async()=>{status.textContent='Login ke Supabase…';await client.signIn(email,password);await showCheck();});
  });
  $('cloudCheck').addEventListener('click',()=>run(showCheck));
  $('cloudQuota').addEventListener('click',()=>run(async()=>{
    status.textContent='Membaca status pengaman dari backend, tanpa inferensi…';
    const data=await client.diagnostic('status'),quota=data.quota;
    if(!quota||quota.ok!==true)throw new AuthError('BACKEND_UNAVAILABLE');
    const number=x=>Number.isFinite(x)?String(x):'belum terbaca';
    status.textContent=`Flag AI server: ${data.environmentEnabled===true?'aktif':'nonaktif'}. Gerbang database: ${quota.enabled===true?'aktif':'nonaktif'}. Konfirmasi Free: ${quota.freeConfirmationValid===true?'masih berlaku':'belum berlaku/kedaluwarsa'}. Pemakaian internal hari ini: ${number(quota.requestsToday)}/${number(quota.dailyRequestLimit)} permintaan, ${number(quota.reservedTokensToday)}/${number(quota.dailyReservedTokenLimit)} token cadangan. Ini ledger internal, bukan sisa kuota Groq. Koneksi provider dan analisis nyata belum dibuktikan oleh pemeriksaan ini.`;
  }));
  $('cloudProvider').addEventListener('click',()=>run(async()=>{
    status.textContent='Memeriksa katalog Groq melalui backend; tidak menjalankan inferensi…';
    const data=await client.diagnostic('provider-check');
    if(data.providerConnection!=='verified')throw new AuthError('BACKEND_UNAVAILABLE');
    status.textContent=`Koneksi katalog Groq terverifikasi melalui Supabase. Model yang ditetapkan ${data.modelAvailable===true?'tersedia':'belum tersedia'}. Ini tidak membuktikan paket gratis, sisa kuota, atau hasil analisis nyata. Analisis tetap nonaktif pada tahap ini.`;
  }));
  $('cloudLogout').addEventListener('click',()=>run(async()=>{await client.signOut();$('cloudEmail').value='';status.textContent='Sesi di komputer ini dihapus. Login kembali bila diperlukan.';}));
})(typeof globalThis!=='undefined'?globalThis:this);
