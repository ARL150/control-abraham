# TV Hub

> Desarrollado por **Softnext**.

Centro de control web para todas tus televisiones: **Samsung, LG webOS, Roku TV (Hisense, TCL, Hitachi, Sharp…)** y cualquier Smart TV con DIAL (Android/Google TV, VIDAA, Fire TV). Se instala como app en el celular desde el navegador. Ábrelo desde tu Mac, PC o celular conectado a la **misma red WiFi** que la televisión: abre apps, usa un control remoto completo, escribe con el teclado y enciende o apaga la TV.

- **Frontend:** Astro 7 + React 19 + TypeScript + Tailwind CSS 4 + Lucide.
- **Backend (servicio local):** Node.js + Express 5 + WebSockets (`ws`) + TypeScript.

El navegador **nunca habla directamente con la TV**: la TV usa un certificado autofirmado (`wss://IP:8002`) que los navegadores bloquean. El servicio local hace de intermediario y la web se comunica con él por REST (`/api`) y WebSocket (`/ws`) para recibir el estado en tiempo real.

```
Celular / Mac ──HTTP + WS──▶ Astro (4321) ──proxy──▶ Servicio local (4000) ──▶ Samsung TV
                                                         ├─ wss://TV:8002  (control remoto, apps, teclado)
                                                         ├─ http://TV:8001 (info, energía, apps por REST)
                                                         ├─ SSDP/UPnP + escaneo de subred (descubrimiento)
                                                         ├─ Wake-on-LAN (encendido)
                                                         └─ SmartThings API (opcional, en la nube)
```

## Marcas compatibles

| Marca | Cómo se conecta | Qué puedes hacer |
|---|---|---|
| Samsung 2016+ (Tizen) | WebSocket `wss://IP:8002`, aviso "TV Hub" en la TV | Todo: control, apps, texto, encendido/apagado |
| Samsung 2014-2015 | Protocolo cifrado con PIN (puertos 8000/8080) | Control, apps por DIAL, encendido/apagado |
| LG webOS | SSAP `wss://IP:3001` (o `ws://IP:3000`), aviso en la TV | Todo: control, apps, texto, encendido por WoL, apagado |
| Roku TV / Roku (Hisense, TCL, Hitachi, Sharp…) | ECP `http://IP:8060`, sin vincular | Todo: control, apps, texto, encendido/apagado |
| Android/Google TV, VIDAA, Fire TV, decodificadores | DIAL (SSDP) | Solo abrir apps compatibles (YouTube, Netflix…) |

Las teclas en Android TV, VIDAA y Fire TV usan protocolos cerrados o cifrados por el fabricante; por eso esas pantallas aparecen como "Solo apps".

## Funciones rápidas

Apagar todas las pantallas, silencio general, temporizador de apagado (15 min a 2 h), cambio de entrada y HDMI, touchpad para moverte deslizando, apodos, cuartos e íconos por pantalla.

## App instalable y vista previa

- `manifest.webmanifest`, íconos y `sw.js` permiten instalarla: en iPhone, **Compartir › Agregar a inicio**; en Android, **⋮ › Instalar app**. El botón **Instalar** de la app muestra los pasos.
- Al compartir el link (WhatsApp, iMessage…) se muestra `og.png` con el título y "Desarrollado por Softnext". La URL pública se toma de `PUBLIC_SITE_URL` (por defecto `https://control-abraham.vercel.app`).

## Instalación

Requisitos: **Node.js 20 o superior**.

```bash
npm install
npm run dev
```

- Web: http://localhost:4321
- Servicio local: http://localhost:4000 (Astro le reenvía `/api` y `/ws` automáticamente)

### Abrirlo desde el celular u otros equipos de tu WiFi

1. Al arrancar, la terminal muestra la dirección de red, por ejemplo `Network http://192.168.1.23:4321/`.
2. En el celular (conectado a la **misma WiFi**) abre esa dirección.
3. Opcional: en Safari, *Compartir › Agregar a pantalla de inicio*, o en Chrome, *Instalar app*, para usarlo como app a pantalla completa.

Si no carga, permite las conexiones entrantes a Node en el firewall de macOS (*Ajustes del Sistema › Red › Firewall*) y, en macOS 15 o posterior, da permiso de **Red local** a tu Terminal en *Privacidad y seguridad › Red local*.

### Dejarlo siempre encendido (recomendado)

Para que funcione con solo abrir la web, sin terminal ni `npm run dev`, instálalo como servicio de macOS. Arranca solo al iniciar sesión y se reinicia si falla:

```bash
npm run service:install     # compila e instala el servicio
npm run service:status      # ver si está activo y su dirección
npm run service:update      # tras cambiar código: recompila y reinicia
npm run service:logs        # ver registros
npm run service:uninstall   # quitarlo
```

Después, desde cualquier cel, tablet o compu de tu WiFi abre `http://IP-DE-TU-MAC:4000` (o `http://nombre-de-tu-mac.local:4000`). En esos dispositivos no hay que instalar nada. Para que la dirección no cambie, reserva la IP de tu Mac en el módem, y evita que la Mac entre en reposo (Ajustes del Sistema › Batería/Energía), porque si duerme el servicio también.

### ¿Y la versión en Vercel?

Una página en internet **no puede controlar la TV**: la TV solo acepta órdenes desde tu red local, y los navegadores bloquean que un sitio `https://` público se conecte a equipos de tu casa. Por eso el despliegue en Vercel funciona como **puerta de entrada**: detecta que está en internet y te pide (una sola vez por dispositivo) la dirección de tu TV Hub de casa para llevarte ahí. Puedes fijarla para todos con la variable de entorno `PUBLIC_HUB_URL` en Vercel (p. ej. `http://mi-mac.local:4000`). En Vercel, el proyecto usa la carpeta `web` como Root Directory con el preset de Astro.

### Modo producción (un solo puerto)

```bash
npm run build
npm start          # sirve la web y la API en http://<tu-ip>:4000
```

## Primeros pasos

1. Enciende la TV.
2. Ve a **Ajustes › Buscar televisiones Samsung**, o escribe la IP de la TV (en la TV: *Configuración › General › Red › Estado de red*).
3. Pulsa **Conectar** y, en la TV, elige **Permitir** en el aviso "Samsung TV Hub". En modelos 2014-2015 la TV muestra un PIN que escribes en la web. El token se guarda y no se vuelve a pedir.
4. Para encender la TV desde la web, activa en la TV *Configuración › General › Red › Configuración experta › **Encender con dispositivo móvil*** (Wake-on-LAN). La MAC se detecta sola al conectar.

Si rechazaste el aviso por error: *Configuración › General › Administrador de dispositivos externos › Administrador de conexión de dispositivos*, y luego pulsa **Reautorizar** en Ajustes.

## Varias pantallas

Puedes guardar todas las Samsung de tu casa, sin importar si son modelos nuevos (2016+) o de 2014-2015: cada una usa su propio protocolo, sus credenciales y su reconexión automática.

- **Inicio › Mis pantallas:** tarjetas con el estado de cada TV para elegir la activa, conectarla y encenderla o apagarla.
- **Encabezado y Control:** selector rápido de pantalla; el control remoto y las apps actúan sobre la TV elegida.
- **Ajustes › Buscar televisiones:** si encuentra varias, el botón **Agregar todas** las guarda de una vez.

## Qué hace y cómo lo hace

| Función | Mecanismo |
|---|---|
| Estado y datos de la TV | `GET http://IP:8001/api/v2/` cada 5 s (nombre, modelo, MAC, `PowerState` en modelos 2019+) |
| Conexión y autorización | WebSocket `wss://IP:8002/api/v2/channels/samsung.remote.control?name=…&token=…`; si falla, `ws://IP:8001` (modelos 2016-2017) |
| Control remoto | `ms.remote.control` con `SendRemoteKey` (`KEY_*`); el servidor solo acepta teclas de una lista blanca |
| Teclado virtual | `SendInputString` en base64; la web avisa cuando la TV tiene el teclado activo (`ms.remote.imeStart`) |
| Lista de apps instaladas | `ed.installedApp.get` por WebSocket; si el firmware no lo permite, `GET :8001/api/v2/applications/{id}` |
| Abrir apps | `ed.apps.launch` (`DEEP_LINK`/`NATIVE_LAUNCH` según `app_type`); si no hay confirmación, `POST :8001/api/v2/applications/{id}`; si la TV no responde, SmartThings `custom.launchapp` |
| Encender | Wake-on-LAN a la MAC, más SmartThings `switch.on` si está configurado; luego se comprueba que la TV responda |
| Apagar | `KEY_POWER` (o SmartThings `switch.off`); luego se comprueba que la TV pase a espera |
| TVs 2014-2015 | Emparejamiento con PIN (`:8080/ws/pairing`), teclas cifradas por socket.io (`:8000`), apps por DIAL (`:8080/ws/apps/NOMBRE`) |
| Descubrir TVs | SSDP M-SEARCH (`urn:samsung.com:device:RemoteControlReceiver:1`, DIAL) + escaneo de la subred /24 en el puerto 8001 |

### Compatibilidad de las aplicaciones

Samsung no publica una lista oficial de IDs. El catálogo (`server/src/tv/apps.ts`) usa los IDs conocidos por la comunidad, y **no se asume que estén instaladas**: al conectar, la app lee la lista real de tu TV y busca cada app por ID y, si no coincide, por nombre (así se detecta, por ejemplo, Crunchyroll, cuyo ID cambia según la región). Cada app muestra:

- **Disponible:** está instalada en tu TV y se puede abrir.
- **No instalada:** no aparece en tu TV; al tocarla se explica por qué.
- **Sin verificar:** la TV no está conectada o el firmware no permite consultarla.

| App | ID Tizen usado |
|---|---|
| YouTube | 111299001912 |
| Netflix | 3201907018807 / 11101200001 |
| Spotify | 3201606009684 |
| Disney+ | 3201901017640 |
| Prime Video | 3201910019365 / 3201512006785 |
| Max | 3201601007230 |
| Apple TV | 3201807016597 |
| Twitch | 3202203026841 |
| Samsung TV Plus | 3201707014489 |
| Crunchyroll | se detecta por nombre |
| Plex | 3201512006963 |

### Diferencias por modelo y firmware

- **2014-2015 (series H/J, p. ej. UN48J6400):** no aceptan el control por WebSocket de los modelos nuevos. La app lo detecta sola por el modelo (`15_…`) y usa el protocolo cifrado: al pulsar **Conectar**, la TV muestra un **PIN de 4 dígitos** que escribes una sola vez en la web. Las teclas viajan cifradas con AES por el puerto 8000 y las apps se abren por **DIAL** (puerto 8080): YouTube, Netflix, Prime Video, HBO y Plex. Estos modelos no permiten enviar texto ni abrir otras apps instaladas (como Spotify) desde fuera; esas aparecen como "Solo con control".
- **2016-2017 (Tizen 2.x-3.x):** WebSocket en el puerto 8001, sin token; no informan `PowerState`.
- **2018 en adelante:** puerto 8002 con token (requiere aceptar el aviso una vez).
- **2019 en adelante:** informan `PowerState` (`on`/`standby`), así que se distingue entre "encendida" y "en espera".
- **Algunos firmwares 2022+** bloquean la API REST de apps; en ese caso se usa solo el WebSocket.
- Samsung TV Plus en algunas versiones es una app de sistema y no acepta lanzamiento externo.

## SmartThings (opcional)

En *Ajustes › SmartThings* pega un token personal de https://account.smartthings.com/tokens con los permisos `r:devices:*` y `x:devices:*`, y vincula tu TV. Sirve para encenderla cuando Wake-on-LAN no funciona (por ejemplo, si la TV está conectada por WiFi y no por cable) y como respaldo para abrir apps.

## Registro

Cada operación (conexiones, teclas de energía, apertura de apps y errores) aparece en *Ajustes › Registro de operaciones* en tiempo real y se guarda en `server/data/hub.log`. La configuración y el token de la TV están en `server/data/config.json` (permisos 600, excluido de git).

## Estructura

```
server/src/
  index.ts           Express + WebSocket /ws
  routes.ts          API REST
  manager.ts         Gestión de TVs, apps y energía
  tv/samsungTv.ts    Protocolo Samsung (WebSocket + REST)
  tv/discovery.ts    SSDP/UPnP + escaneo de red
  tv/apps.ts         Catálogo de apps e IDs Tizen
  tv/legacy.ts       Protocolo cifrado 2014-2015 (PIN + AES), ver THIRD_PARTY_NOTICES.md
  tv/wol.ts          Wake-on-LAN
  smartthings.ts     API SmartThings
web/src/
  pages/             index, apps, remote, settings
  components/        Dashboard, AppsView, Remote, Settings, Header…
  lib/               store en tiempo real, cliente API
```

## Seguridad

El servicio local no tiene contraseña: cualquier equipo de tu red WiFi que abra la página puede controlar la TV. Úsalo solo en redes de confianza y no expongas los puertos 4000/4321 a Internet.
