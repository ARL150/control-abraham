#!/usr/bin/env bash
# Instala Samsung TV Hub como servicio de macOS (LaunchAgent): arranca al iniciar sesión,
# se reinicia si falla y sirve la web + API en el puerto 4000 para toda la red WiFi.
set -euo pipefail

LABEL="com.samsungtvhub.server"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
LOG_DIR="$ROOT/server/data"
PORT="${PORT:-4000}"
NODE_BIN="$(command -v node)"

ip_addr() { ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || echo "TU-IP"; }

case "${1:-}" in
  install)
    [ -f "$ROOT/server/dist/index.js" ] && [ -d "$ROOT/web/dist" ] || { echo "Primero compila: npm run build"; exit 1; }
    mkdir -p "$HOME/Library/LaunchAgents" "$LOG_DIR"
    cat > "$PLIST" <<PL
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>$LABEL</string>
  <key>ProgramArguments</key><array><string>$NODE_BIN</string><string>$ROOT/server/dist/index.js</string></array>
  <key>WorkingDirectory</key><string>$ROOT/server</string>
  <key>EnvironmentVariables</key><dict><key>PORT</key><string>$PORT</string><key>NODE_ENV</key><string>production</string></dict>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>StandardOutPath</key><string>$LOG_DIR/service.log</string>
  <key>StandardErrorPath</key><string>$LOG_DIR/service.log</string>
</dict>
</plist>
PL
    launchctl bootout "gui/$(id -u)/$LABEL" 2>/dev/null || true
    launchctl bootstrap "gui/$(id -u)" "$PLIST"
    echo "✅ Samsung TV Hub instalado como servicio."
    echo "   En esta Mac:      http://localhost:$PORT"
    echo "   En tu celular:    http://$(ip_addr):$PORT"
    ;;
  restart)
    launchctl kickstart -k "gui/$(id -u)/$LABEL" && echo "🔄 Servicio reiniciado."
    ;;
  uninstall)
    launchctl bootout "gui/$(id -u)/$LABEL" 2>/dev/null || true
    rm -f "$PLIST"
    echo "🗑  Servicio eliminado."
    ;;
  status)
    if launchctl print "gui/$(id -u)/$LABEL" >/dev/null 2>&1; then
      echo "🟢 Servicio activo → http://$(ip_addr):$PORT"
    else
      echo "⚪ Servicio no instalado."
    fi
    ;;
  logs)
    tail -n 50 -f "$LOG_DIR/service.log"
    ;;
  *)
    echo "Uso: scripts/service.sh install|restart|uninstall|status|logs"; exit 1;;
esac
