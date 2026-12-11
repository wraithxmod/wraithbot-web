/* WraithBot · Panel web (sin frameworks) */
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clone = (o) => JSON.parse(JSON.stringify(o));
const get = (o, p) => p.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
const set = (o, p, v) => { const ks = p.split('.'); const last = ks.pop(); ks.reduce((a, k) => a[k], o)[last] = v; };
const compact = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(1)}K` : String(n));

const state = { me: null, bot: null, G: null, S: null, O: null, guildId: null, page: 'general' };

async function api(method, url, body) {
  const r = await fetch(url, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (r.status === 401 && url !== '/api/me') { state.me = null; location.hash = '#/'; }
  if (!r.ok) throw new Error(j.error || 'Algo ha fallado');
  return j;
}

function toast(msg, err = false) {
  const t = document.createElement('div');
  t.className = `toast${err ? ' err' : ''}`;
  t.textContent = msg;
  $('#toasts').append(t);
  setTimeout(() => t.remove(), 3500);
}

const iconHTML = (url, name, size = 42) => url
  ? `<img src="${esc(url)}" alt="" width="${size}" height="${size}">`
  : `<div class="icon-fallback" style="width:${size}px;height:${size}px;font-size:${size / 2.6}px">${esc((name || '?').split(/\s+/).map((w) => w[0]).join('').slice(0, 3))}</div>`;

const userAvatar = (u) => (u.avatar ? `https://cdn.discordapp.com/avatars/${u.id}/${u.avatar}.png?size=64` : 'https://cdn.discordapp.com/embed/avatars/0.png');

// ---------- Barra superior ----------
function topbar(withBurger = false) {
  const b = state.bot;
  const u = state.me;
  return `<header class="topbar">
    <div style="display:flex;align-items:center;gap:10px">
      ${withBurger ? '<button class="burger" data-action="burger" aria-label="Menú">☰</button>' : ''}
      <a class="brand" href="#/">${b ? `<img src="${esc(b.avatar)}" alt="">` : '<span class="dot"></span>'}${esc(b?.name || 'WraithBot')}</a>
    </div>
    <div class="user">
      ${u ? `<a class="btn ghost small" href="#/servers">Mis servidores</a>
             <img src="${userAvatar(u)}" alt="" onerror="this.style.visibility='hidden'"><span class="uname">${esc(u.username)}</span>
             <a class="btn ghost small" href="/logout">Salir</a>`
          : '<a class="btn discord small" href="/login">Iniciar sesión</a>'}
    </div>
  </header>`;
}

// ---------- Portada ----------
const FEATURES = [
  ['📈', 'Niveles y rangos', 'XP por mensaje, tarjeta de rango, clasificación pública y roles de recompensa.'],
  ['🛡️', 'Moderación', 'Ban, kick, silencios, advertencias y registro de todo lo que pasa.'],
  ['🤖', 'AutoMod', 'Filtra insultos, spam, enlaces, invitaciones y mayúsculas sin que muevas un dedo.'],
  ['👋', 'Bienvenidas', 'Mensaje y tarjeta de imagen para cada nuevo miembro, más autoroles.'],
  ['📣', 'Alertas', 'Aviso automático cuando empiezas directo en Twitch o subes vídeo a YouTube.'],
  ['🎉', 'Sorteos y más', 'Sorteos, encuestas, roles por reacción, comandos propios y cumpleaños.'],
];

function landing() {
  const b = state.bot;
  return `${topbar()}
  <section class="hero">
    ${b ? `<img class="avatar" src="${esc(b.avatar)}" alt="">` : ''}
    <h1>Todo lo que tu servidor necesita,<br><span>en un solo bot</span></h1>
    <p>Niveles, moderación, bienvenidas, alertas de directos y mucho más. Configúralo todo desde aquí, sin comandos.</p>
    <div class="actions">
      ${b ? `<a class="btn ghost big" href="${esc(b.invite)}" target="_blank" rel="noopener">➕ Añadir a Discord</a>` : ''}
      <a class="btn primary big" href="${state.me ? '#/servers' : '/login'}">Abrir el panel →</a>
    </div>
  </section>
  <section class="features">
    ${FEATURES.map(([ic, t, d]) => `<div class="feature"><div class="ic">${ic}</div><b>${t}</b><span class="muted">${d}</span></div>`).join('')}
  </section>`;
}

// ---------- Selector de servidores ----------
async function serversPage() {
  if (!state.me) { location.href = '/login'; return ''; }
  app(`${topbar()}<div class="loader"></div>`);
  const guilds = await api('GET', '/api/guilds');
  return `${topbar()}
  <div class="page">
    <h1>Elige un servidor</h1>
    <p class="muted">Aparecen los servidores donde tienes permiso de <b>Gestionar servidor</b>.</p>
    <div class="servers">
      ${guilds.length ? guilds.map((g) => `
        <div class="server${g.botIn ? '' : ' off'}">
          <div class="cover">${g.icon ? `<div class="blur" style="background-image:url('${esc(g.icon)}')"></div>` : ''}<div class="icon">${iconHTML(g.icon, g.name, 72)}</div></div>
          <div class="body">
            <span class="name" title="${esc(g.name)}">${esc(g.name)}</span>
            ${g.botIn ? `<a class="btn primary small" href="#/g/${g.id}/general">Configurar</a>`
                      : `<a class="btn ghost small" href="${esc(g.invite)}" target="_blank" rel="noopener">Invitar</a>`}
          </div>
        </div>`).join('') : '<div class="empty" style="grid-column:1/-1">No gestionas ningún servidor.</div>'}
    </div>
  </div>`;
}

// ---------- Ayudantes de formulario ----------
const ch = (id) => state.G.channels.find((c) => c.id === id);
const role = (id) => state.G.roles.find((r) => r.id === id);

function sw(path, rerender = false) {
  return `<input type="checkbox" class="switch" data-bind="${path}" ${rerender ? 'data-rerender="1"' : ''} ${get(state.S, path) ? 'checked' : ''}>`;
}
const row = (title, desc, control) => `<div class="row"><div><b>${title}</b>${desc ? `<small>${desc}</small>` : ''}</div>${control}</div>`;
const field = (label, control, help) => `<div class="field"><label>${label}</label>${control}${help ? `<small>${help}</small>` : ''}</div>`;

function channelOptions(selected, none) {
  return `${none !== false ? `<option value="">${esc(none || '— Ninguno —')}</option>` : ''}
    ${state.G.channels.map((c) => `<option value="${c.id}" ${c.id === selected ? 'selected' : ''}># ${esc(c.name)}</option>`).join('')}`;
}
function roleOptions(selected, none, onlyManageable = true, exclude = []) {
  return `${none !== false ? `<option value="">${esc(none || '— Ninguno —')}</option>` : ''}
    ${state.G.roles.filter((r) => (!onlyManageable || r.manageable) && !exclude.includes(r.id))
      .map((r) => `<option value="${r.id}" ${r.id === selected ? 'selected' : ''}>@ ${esc(r.name)}</option>`).join('')}`;
}
const chanSel = (path, none) => `<select class="input" data-bind="${path}" data-null="1">${channelOptions(get(state.S, path), none)}</select>`;
const roleSel = (path, none) => `<select class="input" data-bind="${path}" data-null="1">${roleOptions(get(state.S, path), none)}</select>`;
const txt = (path, extra = '') => `<input class="input" data-bind="${path}" value="${esc(get(state.S, path) ?? '')}" ${extra}>`;
const num = (path, min, max) => `<input class="input" type="number" data-bind="${path}" min="${min}" max="${max}" value="${get(state.S, path)}">`;
function area(path, vars = [], extra = '') {
  return `<textarea class="input" data-bind="${path}" ${extra}>${esc(get(state.S, path) ?? '')}</textarea>
    ${vars.length ? `<div class="vars">${vars.map((v) => `<button type="button" data-action="insert-var" data-target="${path}" data-var="${v}">${v}</button>`).join('')}</div>` : ''}`;
}

function chip(kind, id, path) {
  const item = kind === 'channel' ? ch(id) : role(id);
  const label = item ? (kind === 'channel' ? `# ${item.name}` : `@ ${item.name}`) : '(eliminado)';
  const dot = kind === 'role' && item?.color ? `<span class="dot" style="background:${item.color}"></span>` : '';
  return `<span class="chip">${dot}${esc(label)}${path ? `<button class="x" data-action="list-remove" data-path="${path}" data-id="${id}" title="Quitar">×</button>` : ''}</span>`;
}
function idList(path, kind, manageable = false) {
  const list = get(state.S, path);
  const opts = kind === 'channel'
    ? state.G.channels.filter((c) => !list.includes(c.id)).map((c) => `<option value="${c.id}"># ${esc(c.name)}</option>`).join('')
    : roleOptions(null, false, manageable, list);
  return `<div class="chips" style="margin-bottom:10px">${list.map((id) => chip(kind, id, path)).join('') || '<small>Ninguno</small>'}</div>
    <select class="input" data-add="${path}"><option value="">＋ Añadir ${kind === 'channel' ? 'canal' : 'rol'}…</option>${opts}</select>`;
}

// Vista previa estilo Discord
function previewText(text, extra = {}) {
  const u = state.me?.username || 'Usuario';
  const vars = {
    user: `<span class="mention">@${esc(u)}</span>`, mention: `<span class="mention">@${esc(u)}</span>`,
    username: esc(u), 'user.name': esc(u), 'user.id': esc(state.me?.id || ''), server: esc(state.G.guild.name),
    membercount: state.G.guild.memberCount, level: 12, channel: '<span class="mention">#general</span>', args: '…', ...extra,
  };
  return esc(text || '').replace(/\{([\w.]+)\}/g, (m, k) => (k in vars ? vars[k] : m))
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/@everyone/g, '<span class="mention">@everyone</span>');
}
function preview(path, withCard = false) {
  const b = state.bot;
  const time = new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  return `<div class="preview">
    <img class="av" src="${esc(b?.avatar || '')}" alt="">
    <div style="min-width:0">
      <div class="who">${esc(b?.name || 'WraithBot')}<span class="tag">APP</span><time>hoy a las ${time}</time></div>
      <div class="msg" data-preview="${path}">${previewText(get(state.S, path))}</div>
      ${withCard ? `<img class="card-img" data-cardpreview src="/api/guilds/${state.G.guild.id}/welcome/preview.png?c=${encodeURIComponent(state.S.color)}" alt="" ${get(state.S, 'welcome.card') ? '' : 'hidden'}>` : ''}
    </div>
  </div>`;
}

const card = (title, desc, body, right = '', disabled = false) => `<section class="card${disabled ? ' disabled' : ''}">
  <div class="ch"><div><h3>${title}</h3>${desc ? `<p>${desc}</p>` : ''}</div>${right}</div>
  <div class="cb">${body}</div></section>`;
const empty = (t) => `<div class="empty">${t}</div>`;

// ---------- Páginas del panel ----------
const PAGES = [
  { id: 'general', icon: '⚙️', name: 'General' },
  { id: 'levels', icon: '📈', name: 'Niveles', on: () => state.S.levels.enabled },
  { id: 'welcome', icon: '👋', name: 'Bienvenidas', on: () => state.S.welcome.enabled || state.S.goodbye.enabled },
  { id: 'automod', icon: '🛡️', name: 'AutoMod', on: () => state.S.automod.enabled },
  { id: 'reactionroles', icon: '🎭', name: 'Roles por reacción', on: () => state.G.reactionRoles.length > 0 },
  { id: 'alerts', icon: '📣', name: 'Alertas', on: () => state.G.alerts.length > 0 },
  { id: 'commands', icon: '✨', name: 'Comandos', on: () => state.G.commands.length > 0 },
  { id: 'timers', icon: '⏰', name: 'Temporizadores', on: () => state.G.timers.length > 0 },
  { id: 'birthdays', icon: '🎂', name: 'Cumpleaños', on: () => Boolean(state.S.birthdays.channel) },
];

const head = (title, desc, right = '') => `<div class="head"><div><h1>${title}</h1><p>${desc}</p></div>${right}</div>`;
const VARS_MEMBER = ['{user}', '{username}', '{server}', '{membercount}'];

const RENDER = {
  general() {
    const { stats, guild } = state.G;
    const lb = `${location.origin}/#/leaderboard/${guild.id}`;
    return head('General', 'Ajustes básicos del bot en este servidor.') + `
      <div class="stats">
        <div class="stat"><b>${compact(guild.memberCount)}</b><span>Miembros</span></div>
        <div class="stat"><b>${compact(stats.ranked)}</b><span>Usuarios con nivel</span></div>
        <div class="stat"><b>${compact(stats.messages)}</b><span>Mensajes contados</span></div>
        <div class="stat"><b>${compact(stats.warnings)}</b><span>Advertencias</span></div>
      </div>
      ${card('Ajustes generales', '', `<div class="grid2">
        ${field('Prefijo', txt('prefix', 'maxlength="5"'), 'Para los comandos personalizados, p. ej. <code>!redes</code>')}
        ${field('Color del bot', `<input type="color" class="input" data-bind="color" value="${esc(state.S.color)}">`, 'Se usa en los embeds y en las tarjetas de imagen.')}
      </div>
      ${field('Canal de registros', chanSel('modlog', '— Desactivado —'), 'Aquí se anotan sanciones, mensajes borrados o editados, entradas y salidas.')}`)}
      ${card('Clasificación pública', 'Comparte este enlace para que todos vean el ranking de niveles.', `
        <div style="display:flex;gap:10px"><input class="input" readonly value="${esc(lb)}" id="lb-url">
        <button class="btn small" data-action="copy" data-target="lb-url">Copiar</button>
        <a class="btn primary small" href="#/leaderboard/${guild.id}">Ver</a></div>`)}
      ${card('Moderación', 'La moderación manual se hace con comandos dentro de Discord.', `<div class="chips">
        ${['/ban', '/unban', '/kick', '/mute', '/unmute', '/warn', '/infractions', '/clearwarns', '/clear', '/slowmode', '/lock', '/unlock', '/giveaway', '/poll', '/embed', '/say']
          .map((c) => `<span class="chip" style="padding-right:12px">${c}</span>`).join('')}</div>`)}`;
  },

  levels() {
    const L = state.S.levels;
    const off = !L.enabled;
    const rewards = state.G.rewards;
    return head('Niveles', 'Los miembros ganan XP al escribir y suben de nivel.', sw('levels.enabled', true)) + `
      ${card('Anuncio de subida de nivel', '', `
        ${row('Anunciar subidas de nivel', '', sw('levels.announce'))}
        <div style="margin-top:16px">${field('Canal', chanSel('levels.channel', 'Mismo canal donde se sube de nivel'))}
        ${field('Mensaje', area('levels.message', ['{user}', '{username}', '{level}', '{server}']))}
        ${preview('levels.message')}</div>`, '', off)}
      ${card('Ganancia de XP', 'Cada mensaje da una cantidad aleatoria entre el mínimo y el máximo.', `<div class="grid3">
        ${field('XP mínima', num('levels.xpMin', 1, 500))}
        ${field('XP máxima', num('levels.xpMax', 1, 500))}
        ${field('Espera (segundos)', num('levels.cooldown', 0, 3600), 'Evita que se gane XP con spam.')}</div>`, '', off)}
      ${card('Recompensas de rol', 'Roles que se dan automáticamente al llegar a un nivel.', `
        ${row('Acumular recompensas', 'Si está apagado, solo se queda el rol del nivel más alto.', sw('levels.stackRewards'))}
        <div class="list" style="margin-top:14px">${rewards.length ? rewards.map((r) => `
          <div class="item"><span class="badge">Nv ${r.level}</span><div class="grow">${chip('role', r.role_id)}</div>
          <button class="btn danger small" data-action="del-reward" data-id="${r.level}">Quitar</button></div>`).join('') : empty('Aún no hay recompensas.')}</div>
        <div class="form-inline">
          ${field('Nivel', '<input class="input" type="number" min="1" max="1000" id="f-rw-level" placeholder="5">')}
          ${field('Rol', `<select class="input" id="f-rw-role">${roleOptions(null, '— Elige un rol —')}</select>`)}
          <button class="btn primary" data-action="add-reward">Añadir</button>
        </div>`, '', off)}
      ${card('Sin XP', 'Canales y roles que no ganan experiencia.', `<div class="grid2">
        ${field('Canales', idList('levels.noXpChannels', 'channel'))}
        ${field('Roles', idList('levels.noXpRoles', 'role'))}</div>`, '', off)}`;
  },

  welcome() {
    const W = state.S.welcome; const B = state.S.goodbye;
    return head('Bienvenidas', 'Saluda a quien entra y despide a quien se va.') + `
      ${card('Mensaje de bienvenida', 'Se envía cuando alguien entra al servidor.', `
        ${field('Canal', chanSel('welcome.channel', '— Elige un canal —'))}
        ${field('Mensaje', area('welcome.message', VARS_MEMBER))}
        ${row('Tarjeta de bienvenida', 'Imagen con el avatar y el número de miembro.', `<input type="checkbox" class="switch" data-bind="welcome.card" data-cardtoggle="1" ${W.card ? 'checked' : ''}>`)}
        ${preview('welcome.message', true)}
        <div style="margin-top:14px"><button class="btn small" data-action="welcome-test">Enviar prueba</button> <small>Guarda antes de probar.</small></div>`,
        sw('welcome.enabled', true), !W.enabled)}
      ${card('Mensaje privado', 'Se envía por MD al nuevo miembro. Déjalo vacío para no enviarlo.', field('', area('welcome.dm', VARS_MEMBER, 'data-null="1" placeholder="Ej.: ¡Hola {username}! Lee las normas en #normas 😊"')))}
      ${card('Autoroles', 'Roles que se dan automáticamente al entrar.', idList('welcome.autoroles', 'role', true))}
      ${card('Mensaje de despedida', 'Se envía cuando alguien sale del servidor.', `
        ${field('Canal', chanSel('goodbye.channel', '— Elige un canal —'))}
        ${field('Mensaje', area('goodbye.message', VARS_MEMBER))}
        ${preview('goodbye.message')}`, sw('goodbye.enabled', true), !B.enabled)}`;
  },

  automod() {
    const A = state.S.automod;
    const off = !A.enabled;
    const F = [
      ['badwords', 'Palabras prohibidas', 'Borra mensajes con las palabras de la lista.'],
      ['invites', 'Invitaciones de Discord', 'Bloquea enlaces discord.gg de otros servidores.'],
      ['links', 'Enlaces', 'Bloquea cualquier enlace.'],
      ['caps', 'Mayúsculas', 'Mensajes con más del 70 % en mayúsculas.'],
      ['spam', 'Spam', 'Más de 5 mensajes en 5 segundos.'],
      ['mentions', 'Menciones masivas', `${A.maxMentions} o más menciones en un mensaje.`],
    ];
    return head('AutoMod', 'Moderación automática 24/7. No afecta a quien tiene permiso de Gestionar mensajes.', sw('automod.enabled', true)) + `
      ${card('Filtros', '', F.map(([k, t, d]) => row(t, d, sw(`automod.filters.${k}`))).join('') +
        `<div style="margin-top:14px">${field('Máximo de menciones', num('automod.maxMentions', 2, 50))}</div>`, '', off)}
      ${card('Palabras prohibidas', 'Se detectan como palabra completa, sin distinguir mayúsculas.', `
        <div class="chips" style="margin-bottom:12px">${A.badwords.map((w) => `<span class="chip">${esc(w)}<button class="x" data-action="list-remove" data-path="automod.badwords" data-id="${esc(w)}">×</button></span>`).join('') || '<small>Lista vacía</small>'}</div>
        <div style="display:flex;gap:10px"><input class="input" id="f-badword" placeholder="Escribe palabras separadas por comas">
        <button class="btn primary" data-action="add-badword">Añadir</button></div>`, '', off)}
      ${card('Acción', 'Qué hace el bot además de borrar el mensaje.', `<select class="input" data-bind="automod.action">
        ${[['delete', 'Solo borrar el mensaje'], ['warn', 'Borrar y dar una advertencia'], ['mute', 'Borrar y silenciar 5 minutos']]
          .map(([v, t]) => `<option value="${v}" ${A.action === v ? 'selected' : ''}>${t}</option>`).join('')}</select>`, '', off)}
      ${card('Excepciones', 'El AutoMod no actuará en estos canales ni con estos roles.', `<div class="grid2">
        ${field('Canales', idList('automod.ignoredChannels', 'channel'))}
        ${field('Roles', idList('automod.ignoredRoles', 'role'))}</div>`, '', off)}`;
  },

  reactionroles() {
    const rr = state.G.reactionRoles;
    const emo = (e) => (/^\d+$/.test(e) ? `<img src="https://cdn.discordapp.com/emojis/${e}.png" width="26" height="26" alt="">` : esc(e));
    return head('Roles por reacción', 'Los miembros reaccionan a un mensaje para obtener un rol.') + `
      ${card('Roles configurados', '', `<div class="list">${rr.length ? rr.map((r) => `
        <div class="item"><span class="badge" style="font-size:22px">${emo(r.emoji)}</span>
          <div class="grow">${chip('role', r.role_id)}<small>en ${esc(ch(r.channel_id) ? `#${ch(r.channel_id).name}` : 'canal eliminado')} ·
          <a href="https://discord.com/channels/${state.G.guild.id}/${r.channel_id}/${r.message_id}" target="_blank" rel="noopener" style="color:var(--accent2)">ver mensaje</a></small></div>
          <button class="btn danger small" data-action="del-rr" data-mid="${r.message_id}" data-emoji="${esc(r.emoji)}">Quitar</button></div>`).join('') : empty('Todavía no hay roles por reacción.')}</div>`)}
      ${card('Añadir rol por reacción', 'Para copiar la ID de un mensaje activa el Modo desarrollador en Discord (Ajustes → Avanzado) y haz clic derecho en el mensaje → Copiar ID.', `
        <div class="grid2">
          ${field('Canal', `<select class="input" id="f-rr-ch">${channelOptions(null, '— Elige un canal —')}</select>`)}
          ${field('ID del mensaje', '<input class="input" id="f-rr-msg" placeholder="123456789012345678">')}
          ${field('Emoji', '<input class="input" id="f-rr-emoji" placeholder="🎮 o <:nombre:id>">')}
          ${field('Rol', `<select class="input" id="f-rr-role">${roleOptions(null, '— Elige un rol —')}</select>`)}
        </div>
        <button class="btn primary" data-action="add-rr" style="margin-top:6px">Añadir</button>`)}`;
  },

  alerts() {
    const list = state.G.alerts;
    return head('Alertas', 'Avisa en Discord cuando empieza un directo o se sube un vídeo.') + `
      ${state.G.twitchReady ? '' : `<div class="card"><div class="cb">⚠️ Las alertas de <b>Twitch</b> necesitan <code>TWITCH_CLIENT_ID</code> y <code>TWITCH_CLIENT_SECRET</code> en el archivo .env. Las de YouTube funcionan sin claves.</div></div>`}
      ${card('Alertas activas', 'Se comprueban cada 3 minutos.', `<div class="list">${list.length ? list.map((a) => `
        <div class="item"><span class="badge ${a.platform}">${a.platform === 'twitch' ? 'TW' : 'YT'}</span>
          <div class="grow"><b>${esc(a.account_name)}</b><small>→ ${esc(ch(a.channel_id) ? `#${ch(a.channel_id).name}` : 'canal eliminado')}${a.message ? ` · ${esc(a.message)}` : ''}</small></div>
          <button class="btn danger small" data-action="del-alert" data-id="${a.id}">Quitar</button></div>`).join('') : empty('No hay alertas configuradas.')}</div>`)}
      ${card('Añadir alerta', '', `<div class="grid2">
          ${field('Plataforma', '<select class="input" id="f-al-plat"><option value="twitch">🟣 Twitch</option><option value="youtube">🔴 YouTube</option></select>')}
          ${field('Canal de Twitch o YouTube', '<input class="input" id="f-al-acc" placeholder="wraithxwf · @Wraithxwf · enlace">')}
        </div>
        ${field('Canal de Discord', `<select class="input" id="f-al-ch">${channelOptions(null, '— Elige un canal —')}</select>`)}
        ${field('Mensaje (opcional)', '<input class="input" id="f-al-msg" placeholder="@everyone 🔴 ¡{streamer} está en directo! {link}">',
          'Twitch: {streamer} {title} {game} {link} · YouTube: {author} {title} {link}')}
        <button class="btn primary" data-action="add-alert">Añadir alerta</button>`)}`;
  },

  commands() {
    const p = esc(state.S.prefix);
    const list = state.G.commands;
    return head('Comandos personalizados', `Respuestas automáticas cuando alguien escribe <b>${p}nombre</b>.`) + `
      ${card('Tus comandos', '', `<div class="list">${list.length ? list.map((c) => `
        <div class="item"><span class="badge" style="font-family:ui-monospace,monospace">${p}</span>
          <div class="grow"><b>${p}${esc(c.name)}</b><small>${esc(c.response)}</small></div>
          <button class="btn small" data-action="edit-cmd" data-id="${esc(c.name)}">Editar</button>
          <button class="btn danger small" data-action="del-cmd" data-id="${esc(c.name)}">Borrar</button></div>`).join('') : empty('No hay comandos todavía.')}</div>`)}
      ${card('Crear o editar comando', 'Si el nombre ya existe, se sobrescribe.', `
        ${field('Nombre', `<input class="input" id="f-cmd-name" placeholder="redes" maxlength="32">`)}
        ${field('Respuesta', `<textarea class="input" id="f-cmd-resp" placeholder="📺 YouTube: … · 🟣 Twitch: …"></textarea>
          <div class="vars">${['{user}', '{username}', '{server}', '{channel}', '{args}'].map((v) => `<button type="button" data-action="insert-var" data-target="#f-cmd-resp" data-var="${v}">${v}</button>`).join('')}</div>`)}
        <button class="btn primary" data-action="add-cmd">Guardar comando</button>`)}`;
  },

  timers() {
    const list = state.G.timers;
    return head('Mensajes temporizados', 'Mensajes que el bot repite cada cierto tiempo.') + `
      ${card('Temporizadores', '', `<div class="list">${list.length ? list.map((t) => `
        <div class="item"><span class="badge">${t.interval_min >= 60 && t.interval_min % 60 === 0 ? `${t.interval_min / 60}h` : `${t.interval_min}m`}</span>
          <div class="grow"><b>${esc(ch(t.channel_id) ? `#${ch(t.channel_id).name}` : 'canal eliminado')}</b><small>${esc(t.message)}</small></div>
          <button class="btn danger small" data-action="del-timer" data-id="${t.id}">Quitar</button></div>`).join('') : empty('No hay temporizadores.')}</div>`)}
      ${card('Nuevo temporizador', '', `<div class="grid2">
          ${field('Canal', `<select class="input" id="f-tm-ch">${channelOptions(null, '— Elige un canal —')}</select>`)}
          ${field('Cada (minutos)', '<input class="input" type="number" id="f-tm-min" min="5" max="10080" value="60">')}
        </div>
        ${field('Mensaje', '<textarea class="input" id="f-tm-msg" placeholder="¡No olvides seguirme en Twitch! 🟣"></textarea>')}
        <button class="btn primary" data-action="add-timer">Crear</button>`)}`;
  },

  birthdays() {
    return head('Cumpleaños', `Felicita a los miembros en su día. Ellos guardan su fecha con <b>/birthday set</b>. Hay ${state.G.stats.birthdays} guardados.`) + `
      ${card('Felicitaciones', '', `<div class="grid2">
          ${field('Canal', chanSel('birthdays.channel', '— Desactivado —'))}
          ${field('Rol del cumpleañero', roleSel('birthdays.role', '— Ninguno —'), 'Se da durante ese día.')}
        </div>
        ${field('Mensaje', area('birthdays.message', ['{user}', '{username}', '{server}']))}
        ${preview('birthdays.message')}`)}`;
  },
};

function dashboard() {
  const { guild } = state.G;
  return `${topbar(true)}
  <div class="dash">
    <aside class="side">
      <div class="guild">${iconHTML(guild.icon, guild.name)}<div style="min-width:0"><b>${esc(guild.name)}</b><small>${compact(guild.memberCount)} miembros</small></div></div>
      <nav class="nav">${PAGES.map((p) => `<a href="#/g/${guild.id}/${p.id}" class="${state.page === p.id ? 'active' : ''}">
        <span class="ico">${p.icon}</span>${p.name}${p.on ? `<span class="state${p.on() ? ' on' : ''}"></span>` : ''}</a>`).join('')}
        <div class="label">Más</div>
        <a href="#/leaderboard/${guild.id}"><span class="ico">🏆</span>Clasificación</a>
        <a href="#/servers"><span class="ico">↩️</span>Cambiar servidor</a>
      </nav>
    </aside>
    <main class="main">${RENDER[state.page]()}</main>
  </div>
  <div class="savebar"><span>⚠️ ¡Tienes cambios sin guardar!</span>
    <div class="acts"><button class="btn ghost small" data-action="reset">Descartar</button><button class="btn primary small" data-action="save">Guardar cambios</button></div>
  </div>`;
}

// ---------- Clasificación pública ----------
async function leaderboardPage(id) {
  app(`${topbar()}<div class="loader"></div>`);
  const d = await api('GET', `/api/leaderboard/${id}`);
  document.documentElement.style.setProperty('--accent', d.color);
  return `${topbar()}
  <div class="page">
    <div class="lb-head">${iconHTML(d.guild.icon, d.guild.name, 80)}<div><h1>${esc(d.guild.name)}</h1><span class="muted">Clasificación de niveles · ${compact(d.guild.memberCount)} miembros</span></div></div>
    <div class="lb-layout">
      <div class="card">${d.players.length ? d.players.map((p, n) => `
        <div class="player"><span class="pos">${n + 1}</span>${iconHTML(p.avatar, p.name, 44)}
          <div style="min-width:0"><b>${esc(p.name)}</b><div class="bar"><i style="width:${Math.round((p.current / p.needed) * 100)}%"></i></div></div>
          <div class="num hide-m"><b>${compact(p.messages)}</b><span>Mensajes</span></div>
          <div class="num hide-m"><b>${compact(p.xp)}</b><span>XP</span></div>
          <div class="lvl">${p.level}</div></div>`).join('') : '<div class="cb">' + empty('Nadie tiene XP todavía. ¡Empieza a escribir!') + '</div>'}</div>
      <div class="card"><div class="ch"><h3>🎁 Recompensas</h3></div><div class="cb">${d.rewards.length ? `<div class="list">${d.rewards.map((r) => `
        <div class="item"><span class="badge">Nv ${r.level}</span><span class="chip"><span class="dot" style="background:${esc(r.color)}"></span>${esc(r.name)}</span></div>`).join('')}</div>` : '<small>Sin recompensas de rol.</small>'}</div></div>
    </div>
  </div>`;
}

// ---------- Guardado ----------
const dirty = () => state.S && JSON.stringify(state.S) !== state.O;
function updateSaveBar() { $('.savebar')?.classList.toggle('show', Boolean(dirty())); }
function rerenderMain() {
  const main = $('.main');
  if (!main) return;
  main.innerHTML = RENDER[state.page]();
  document.querySelectorAll('.nav a').forEach((a) => {
    const p = PAGES.find((x) => a.getAttribute('href').endsWith(`/${x.id}`));
    const dot = a.querySelector('.state');
    if (p?.on && dot) dot.classList.toggle('on', Boolean(p.on()));
  });
  updateSaveBar();
}

function applySnapshot(snap) {
  const settings = state.S;
  state.G = snap;
  state.S = settings;
  rerenderMain();
}

async function guildAction(method, sub, body, okMsg) {
  try {
    const snap = await api(method, `/api/guilds/${state.G.guild.id}${sub}`, body);
    applySnapshot(snap);
    if (okMsg) toast(okMsg);
    return true;
  } catch (e) { toast(e.message, true); return false; }
}
const val = (id) => $(id)?.value.trim();

const ACTIONS = {
  async save(btn) {
    btn.disabled = true;
    try {
      state.S = await api('PATCH', `/api/guilds/${state.G.guild.id}/settings`, state.S);
      state.O = JSON.stringify(state.S);
      rerenderMain();
      toast('Cambios guardados ✅');
    } catch (e) { toast(e.message, true); }
    btn.disabled = false;
  },
  reset() { state.S = JSON.parse(state.O); rerenderMain(); },
  burger() { $('.side')?.classList.toggle('open'); },
  copy(btn) { const el = $(`#${btn.dataset.target}`); navigator.clipboard?.writeText(el.value); toast('Enlace copiado'); },
  'insert-var'(btn) {
    const t = btn.dataset.target.startsWith('#') ? $(btn.dataset.target) : $(`[data-bind="${btn.dataset.target}"]`);
    if (!t) return;
    const pos = t.selectionStart ?? t.value.length;
    t.value = t.value.slice(0, pos) + btn.dataset.var + t.value.slice(t.selectionEnd ?? pos);
    t.focus(); t.selectionStart = t.selectionEnd = pos + btn.dataset.var.length;
    t.dispatchEvent(new Event('input', { bubbles: true }));
  },
  'list-remove'(btn) {
    const list = get(state.S, btn.dataset.path);
    set(state.S, btn.dataset.path, list.filter((x) => x !== btn.dataset.id));
    rerenderMain();
  },
  'add-badword'() {
    const words = val('#f-badword').split(',').map((w) => w.trim().toLowerCase()).filter(Boolean);
    if (!words.length) return;
    state.S.automod.badwords = [...new Set([...state.S.automod.badwords, ...words])];
    rerenderMain();
  },
  'add-reward'() { return guildAction('POST', '/rewards', { level: Number(val('#f-rw-level')), roleId: val('#f-rw-role') }, 'Recompensa añadida'); },
  'del-reward'(btn) { return guildAction('DELETE', `/rewards/${btn.dataset.id}`, null, 'Recompensa eliminada'); },
  'add-cmd'() { return guildAction('POST', '/commands', { name: val('#f-cmd-name'), response: $('#f-cmd-resp').value }, 'Comando guardado'); },
  'edit-cmd'(btn) {
    const c = state.G.commands.find((x) => x.name === btn.dataset.id);
    $('#f-cmd-name').value = c.name; $('#f-cmd-resp').value = c.response; $('#f-cmd-resp').focus();
  },
  'del-cmd'(btn) { return guildAction('DELETE', `/commands/${encodeURIComponent(btn.dataset.id)}`, null, 'Comando borrado'); },
  'add-timer'() { return guildAction('POST', '/timers', { channelId: val('#f-tm-ch'), minutes: Number(val('#f-tm-min')), message: $('#f-tm-msg').value }, 'Temporizador creado'); },
  'del-timer'(btn) { return guildAction('DELETE', `/timers/${btn.dataset.id}`, null, 'Temporizador eliminado'); },
  async 'add-alert'(btn) {
    btn.disabled = true;
    await guildAction('POST', '/alerts', { platform: val('#f-al-plat'), account: val('#f-al-acc'), channelId: val('#f-al-ch'), message: val('#f-al-msg') }, 'Alerta añadida');
    btn.disabled = false;
  },
  'del-alert'(btn) { return guildAction('DELETE', `/alerts/${btn.dataset.id}`, null, 'Alerta eliminada'); },
  'add-rr'() { return guildAction('POST', '/reactionroles', { channelId: val('#f-rr-ch'), messageId: val('#f-rr-msg'), emoji: val('#f-rr-emoji'), roleId: val('#f-rr-role') }, 'Rol por reacción añadido'); },
  'del-rr'(btn) { return guildAction('DELETE', `/reactionroles/${btn.dataset.mid}/${encodeURIComponent(btn.dataset.emoji)}`, null, 'Eliminado'); },
  async 'welcome-test'() {
    if (dirty()) { $('.savebar')?.classList.add('shake'); setTimeout(() => $('.savebar')?.classList.remove('shake'), 400); return toast('Guarda los cambios antes de probar', true); }
    try { await api('POST', `/api/guilds/${state.G.guild.id}/welcome/test`); toast('Bienvenida de prueba enviada 👋'); } catch (e) { toast(e.message, true); }
  },
};

// ---------- Eventos ----------
function onBind(el) {
  const path = el.dataset.bind;
  let v;
  if (el.type === 'checkbox') v = el.checked;
  else if (el.type === 'number') { v = Number(el.value); if (!Number.isFinite(v)) return; }
  else v = el.dataset.null && el.value.trim() === '' ? null : el.value;
  set(state.S, path, v);
  document.querySelectorAll(`[data-preview="${path}"]`).forEach((p) => { p.innerHTML = previewText(v); });
  if (el.dataset.cardtoggle) $('[data-cardpreview]')?.toggleAttribute('hidden', !v);
  if (el.dataset.rerender) rerenderMain();
  updateSaveBar();
}

document.addEventListener('input', (e) => { const el = e.target.closest('[data-bind]'); if (el && el.type !== 'checkbox' && el.tagName !== 'SELECT') onBind(el); });
document.addEventListener('change', (e) => {
  const el = e.target;
  if (el.dataset.bind && (el.type === 'checkbox' || el.tagName === 'SELECT' || el.type === 'color')) onBind(el);
  if (el.dataset.add && el.value) {
    const list = get(state.S, el.dataset.add);
    if (!list.includes(el.value)) list.push(el.value);
    rerenderMain();
  }
});
document.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-action]');
  if (btn && ACTIONS[btn.dataset.action]) { e.preventDefault(); ACTIONS[btn.dataset.action](btn); return; }
  if (e.target.closest('.nav a')) $('.side')?.classList.remove('open');
});
window.addEventListener('beforeunload', (e) => { if (dirty()) { e.preventDefault(); e.returnValue = ''; } });

// ---------- Router ----------
const app = (html) => { $('#app').innerHTML = html; };
let lastHash = location.hash;

async function route() {
  const hash = location.hash || '#/';
  const parts = hash.slice(2).split('/');
  document.documentElement.style.removeProperty('--accent');
  try {
    if (parts[0] === 'g' && parts[1]) {
      if (!state.me) { location.href = '/login'; return; }
      if (state.guildId && state.guildId !== parts[1] && dirty() && !confirm('Tienes cambios sin guardar. ¿Salir igualmente?')) { history.replaceState(null, '', lastHash); return; }
      state.page = RENDER[parts[2]] ? parts[2] : 'general';
      if (state.guildId !== parts[1]) {
        app(`${topbar()}<div class="loader"></div>`);
        state.G = await api('GET', `/api/guilds/${parts[1]}`);
        state.S = clone(state.G.settings);
        state.O = JSON.stringify(state.S);
        state.guildId = parts[1];
      }
      document.documentElement.style.setProperty('--accent', state.S.color);
      app(dashboard());
      updateSaveBar();
      window.scrollTo(0, 0);
    } else {
      if (dirty() && !confirm('Tienes cambios sin guardar. ¿Salir igualmente?')) { history.replaceState(null, '', lastHash); return; }
      state.guildId = null; state.S = null; state.O = null;
      if (parts[0] === 'servers') app(await serversPage());
      else if (parts[0] === 'leaderboard' && parts[1]) app(await leaderboardPage(parts[1]));
      else { app(landing()); if (parts[0] === 'error') toast('No se pudo iniciar sesión. Inténtalo de nuevo.', true); }
    }
    lastHash = location.hash;
  } catch (e) {
    app(`${topbar()}<div class="page"><h1>Ups…</h1><p class="muted">${esc(e.message)}</p><a class="btn primary" href="#/servers">Volver</a></div>`);
  }
}

(async () => {
  const me = await api('GET', '/api/me').catch(() => ({}));
  state.me = me.user || null;
  state.bot = me.bot || null;
  window.addEventListener('hashchange', route);
  route();
})();
