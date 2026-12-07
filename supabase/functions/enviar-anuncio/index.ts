// Envía cada anuncio nuevo como notificación push (Firebase Cloud Messaging, API HTTP v1) a todos los dispositivos
// suscritos al tema "anuncios". Lo llama un Database Webhook de Supabase (INSERT en public.anuncios).
// Secretos necesarios (supabase secrets set ...): FIREBASE_SERVICE_ACCOUNT (JSON completo de la cuenta de servicio) y WEBHOOK_SECRET.
const cuenta = JSON.parse(Deno.env.get('FIREBASE_SERVICE_ACCOUNT') ?? '{}');
const secreto = Deno.env.get('WEBHOOK_SECRET') ?? '';

const b64 = (b: ArrayBuffer | string) => {
  const bytes = typeof b === 'string' ? new TextEncoder().encode(b) : new Uint8Array(b);
  let s = ''; bytes.forEach((x) => (s += String.fromCharCode(x)));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

async function tokenGoogle(): Promise<string> {
  const ahora = Math.floor(Date.now() / 1000);
  const cab = b64(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const cuerpo = b64(JSON.stringify({ iss: cuenta.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud: 'https://oauth2.googleapis.com/token', iat: ahora, exp: ahora + 3600 }));
  const pem = String(cuenta.private_key).replace(/-----[A-Z ]+-----/g, '').replace(/\s+/g, '');
  const clave = await crypto.subtle.importKey('pkcs8', Uint8Array.from(atob(pem), (c) => c.charCodeAt(0)), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const firma = b64(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', clave, new TextEncoder().encode(`${cab}.${cuerpo}`)));
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${cab}.${cuerpo}.${firma}` }),
  });
  if (!r.ok) throw new Error('token ' + r.status);
  return (await r.json()).access_token;
}

Deno.serve(async (req) => {
  if (!secreto || req.headers.get('x-webhook-secret') !== secreto) return new Response('no autorizado', { status: 401 });
  let p: { type?: string; record?: { titulo?: string; mensaje?: string; activo?: boolean; inicia_en?: string } };
  try { p = await req.json(); } catch { return new Response('json inválido', { status: 400 }); }
  const a = p.record;
  if (p.type !== 'INSERT' || !a?.titulo || !a.activo) return new Response('sin envío', { status: 200 });
  if (a.inicia_en && new Date(a.inicia_en).getTime() > Date.now() + 60_000) return new Response('programado a futuro: no se envía', { status: 200 });
  const r = await fetch(`https://fcm.googleapis.com/v1/projects/${cuenta.project_id}/messages:send`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${await tokenGoogle()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: { topic: 'anuncios', data: { titulo: a.titulo.slice(0, 120), mensaje: (a.mensaje ?? '').slice(0, 400) }, android: { priority: 'HIGH' } } }),
  });
  return new Response(r.ok ? 'enviado' : 'error fcm ' + r.status, { status: r.ok ? 200 : 502 });
});
