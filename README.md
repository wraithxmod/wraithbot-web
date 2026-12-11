# WraithBot Web

Panel de control de WraithBot, en un proyecto separado del bot. Permite iniciar sesión con Discord, elegir un servidor y configurar todos los módulos desde el navegador. Incluye una clasificación pública de niveles.

```
Navegador ──► wraithbot-web (login + panel) ──► API del bot (wraithbot, con API_KEY) ──► Discord
```

La web no guarda datos: todo se lee y se escribe en el bot a través de su API, y el bot comprueba en cada petición que el usuario tiene permiso de **Gestionar servidor**.

## Requisitos

- El proyecto **wraithbot** funcionando, con `API_KEY` puesta en su `.env`.
- [Node.js 18 o superior](https://nodejs.org).

## 1. Configurar Discord

En https://discord.com/developers/applications, abre la aplicación de tu bot y ve a **OAuth2**:

1. Copia el **Client ID** y el **Client Secret**.
2. En **Redirects** añade `http://localhost:3000/callback` (y más tarde `https://TU-WEB/callback`).

## 2. Ejecutarlo en tu PC

```bash
npm install
cp .env.example .env     # en Windows: copy .env.example .env
npm start
```

Rellena el `.env`:

| Variable | Qué poner |
|---|---|
| `CLIENT_ID` / `CLIENT_SECRET` | Los de OAuth2 |
| `DASHBOARD_URL` | `http://localhost:3000` en tu PC, o la dirección pública de la web |
| `SESSION_SECRET` | Una frase larga y aleatoria |
| `BOT_API_URL` | Dónde está la API del bot (`http://localhost:3001` si el bot corre en tu PC) |
| `API_KEY` | La misma clave que pusiste en el `.env` del bot |

Abre http://localhost:3000 (con el bot encendido).

## 3. Subirla a Render

1. Sube esta carpeta a su propio repositorio de GitHub.
2. En Render: **New → Blueprint** y elige el repositorio (usa `render.yaml`).
3. Rellena las variables: `BOT_API_URL` es la dirección `https://….onrender.com` del servicio del bot.
4. Añade `https://TU-WEB/callback` en los *Redirects* de OAuth2.

La web puede ir en el plan gratuito, porque no guarda nada. También puedes ponerla en tu propio dominio (por ejemplo `panel.wraithx.ai`) desde los ajustes de Render.

## Páginas

General (prefijo, color, registros, estadísticas) · Niveles · Bienvenidas · AutoMod · Roles por reacción · Alertas de Twitch/YouTube · Comandos personalizados · Temporizadores · Cumpleaños · Clasificación pública en `/#/leaderboard/ID_DEL_SERVIDOR`.

## Estructura

```
server.js        login con Discord y puente hacia la API del bot
public/
  index.html     página
  style.css      diseño
  app.js         lógica del panel
assets/fonts/    fuente Poppins (licencia SIL Open Font License)
```
