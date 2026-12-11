// WraithBot Web: panel de control. Se encarga del login con Discord y
// reenvía las peticiones a la API del bot (proyecto wraithbot) con la API_KEY.
require('dotenv').config();
const express = require('express');
const cookieSession = require('cookie-session');
const crypto = require('crypto');
const path = require('path');

const PORT = Number(process.env.PORT) || 3000;
const BASE = (process.env.DASHBOARD_URL || `http://localhost:${PORT}`).replace(/\/$/, '');
const BOT_API = (process.env.BOT_API_URL || 'http://localhost:3001').replace(/\/$/, '');
const { CLIENT_ID, CLIENT_SECRET, API_KEY } = process.env;

for (const [k, v] of Object.entries({ CLIENT_ID, CLIENT_SECRET, API_KEY })) {
  if (!v) { console.error(`Falta ${k} en el archivo .env`); process.exit(1); }
}
if (!process.env.SESSION_SECRET) console.warn('Falta SESSION_SECRET: las sesiones se cerrarán al reiniciar.');

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '100kb' }));
app.use(cookieSession({
  name: 'wb_session',
  keys: [process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex')],
  maxAge: 7 * 864e5, sameSite: 'lax', httpOnly: true, secure: BASE.startsWith('https'),
}));
app.use('/fonts', express.static(path.join(__dirname, 'assets', 'fonts')));
app.use(express.static(path.join(__dirname, 'public')));

const h = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch((e) => {
  console.error('[Web]', e.message);
  res.status(e.status || 500).json({ error: e.publicMessage || 'Error interno' });
});
const bad = (msg, status = 400) => Object.assign(new Error(msg), { publicMessage: msg, status });

// ---------- Llamadas a la API del bot ----------
async function bot(method, p, { userId, body, raw } = {}) {
  let r;
  try {
    r = await fetch(`${BOT_API}${p}`, {
      method,
      headers: { 'X-Api-Key': API_KEY, ...(userId ? { 'X-User-Id': userId } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw bad('No se puede conectar con el bot. ¿Está encendido y BOT_API_URL es correcta?', 502);
  }
  if (r.status === 401) throw bad('La API_KEY de la web no coincide con la del bot', 502);
  if (raw) return r;
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw bad(j.error || 'Error del bot', r.status);
  return j;
}

async function discord(p, token) {
  const r = await fetch(`https://discord.com/api/v10${p}`, { headers: { Authorization: `Bearer ${token}` } });
  if (!r.ok) throw bad('Sesión de Discord caducada', r.status === 401 ? 401 : 502);
  return r.json();
}

// ---------- Login con Discord ----------
app.get('/login', (req, res) => {
  const state = crypto.randomBytes(16).toString('hex');
  req.session.state = state;
  const p = new URLSearchParams({ client_id: CLIENT_ID, redirect_uri: `${BASE}/callback`, response_type: 'code', scope: 'identify guilds', state, prompt: 'none' });
  res.redirect(`https://discord.com/oauth2/authorize?${p}`);
});

app.get('/callback', h(async (req, res) => {
  const { code, state } = req.query;
  if (!code || !state || state !== req.session.state) return res.redirect('/');
  const r = await fetch('https://discord.com/api/v10/oauth2/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: CLIENT_ID, client_secret: CLIENT_SECRET, grant_type: 'authorization_code', code, redirect_uri: `${BASE}/callback` }),
  });
  const tok = await r.json();
  if (!tok.access_token) { console.error('[Web] OAuth:', tok); return res.redirect('/#/error'); }
  const u = await discord('/users/@me', tok.access_token);
  req.session = { user: { id: u.id, username: u.global_name || u.username, avatar: u.avatar }, token: tok.access_token };
  res.redirect('/#/servers');
}));

app.get('/logout', (req, res) => { req.session = null; res.redirect('/'); });

const auth = (req, res, next) => (req.session?.user ? next() : res.status(401).json({ error: 'No has iniciado sesión' }));

// ---------- API para el navegador ----------
app.get('/api/me', h(async (req, res) => {
  const b = await bot('GET', '/api/bot').catch(() => null);
  res.json({ user: req.session?.user || null, bot: b && { id: b.id, name: b.name, avatar: b.avatar, guilds: b.guilds, invite: b.invite } });
}));

const guildCache = new Map(); // userId -> { at, list }
app.get('/api/guilds', auth, h(async (req, res) => {
  const uid = req.session.user.id;
  let entry = guildCache.get(uid);
  if (!entry || Date.now() - entry.at > 30_000) {
    try {
      entry = { at: Date.now(), list: await discord('/users/@me/guilds', req.session.token) };
    } catch (e) {
      if (e.status === 401) req.session = null;
      throw e;
    }
    guildCache.set(uid, entry);
  }
  const b = await bot('GET', '/api/bot');
  const botGuilds = new Set(b.guildIds);
  res.json(entry.list
    .filter((g) => g.owner || (BigInt(g.permissions) & 0x20n) === 0x20n)
    .map((g) => ({
      id: g.id, name: g.name,
      icon: g.icon ? `https://cdn.discordapp.com/icons/${g.id}/${g.icon}.png?size=128` : null,
      botIn: botGuilds.has(g.id), invite: `${b.invite}&guild_id=${g.id}&disable_guild_select=true`,
    }))
    .sort((a, c) => c.botIn - a.botIn || a.name.localeCompare(c.name)));
}));

// Clasificación pública (sin login)
app.get('/api/leaderboard/:id', h(async (req, res) => {
  if (!/^\d{17,20}$/.test(req.params.id)) throw bad('Servidor no válido', 404);
  res.json(await bot('GET', `/api/leaderboard/${req.params.id}`));
}));

// Imagen de la tarjeta de bienvenida
app.get('/api/guilds/:id/welcome/preview.png', auth, h(async (req, res) => {
  const qs = req.query.c ? `?c=${encodeURIComponent(req.query.c)}` : '';
  const r = await bot('GET', `/api/guilds/${req.params.id}/welcome/preview.png${qs}`, { userId: req.session.user.id, raw: true });
  if (!r.ok) return res.status(r.status).end();
  res.type('png').set('Cache-Control', 'private, max-age=300').send(Buffer.from(await r.arrayBuffer()));
}));

// Todo lo demás de un servidor se reenvía al bot, que comprueba los permisos del usuario
app.all('/api/guilds/:id*', auth, h(async (req, res) => {
  if (!/^\d{17,20}$/.test(req.params.id)) throw bad('Servidor no válido', 404);
  const body = ['POST', 'PATCH', 'PUT'].includes(req.method) ? req.body : undefined;
  res.json(await bot(req.method, req.originalUrl.split('?')[0], { userId: req.session.user.id, body }));
}));

app.listen(PORT, () => console.log(`🌐 Panel web en ${BASE} (bot: ${BOT_API})`));
