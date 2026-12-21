#!/usr/bin/env bash
# Instala el motor la primera vez y comprueba lo que necesita el estudio de vídeo.
set -u
SKILL="$(cd "$(dirname "$0")/.." && pwd)"
CONFIG="$HOME/.config/a2r-video"
ok=1
bien() { printf "  ✓ %s\n" "$1"; }
mal() { printf "  ✗ %s\n    → %s\n" "$1" "$2"; ok=0; }

echo "Estudio de vídeo de A2R"

if command -v node >/dev/null && [ "$(node -p 'process.versions.node.split(".")[0]')" -ge 20 ]; then bien "Node $(node -v)"; else mal "Node 20 o más" "Instálalo desde nodejs.org"; fi
if command -v ffmpeg >/dev/null; then bien "ffmpeg"; else mal "ffmpeg" "brew install ffmpeg"; fi
if [ -d "/Applications/Google Chrome.app" ]; then bien "Google Chrome"; else mal "Google Chrome" "Instálalo desde google.com/chrome (lo usan las capturas)"; fi

if [ ! -d "$SKILL/engine/node_modules/remotion" ]; then
  echo "  … instalando el motor de vídeo (1–2 min)"
  (cd "$SKILL/engine" && npm install --no-audit --no-fund >/dev/null 2>&1) && bien "Motor instalado" || mal "Motor" "cd $SKILL/engine && npm install"
else
  bien "Motor de vídeo"
fi

mkdir -p "$CONFIG/music"
if grep -q '^ELEVENLABS_API_KEY=.\+' "$CONFIG/.env" 2>/dev/null; then bien "Clave de ElevenLabs"; else mal "Clave de ElevenLabs" "Añade ELEVENLABS_API_KEY=… en $CONFIG/.env (pídesela a quien gestione la cuenta de A2R)"; fi
if grep -q '^GOOGLE_GENERATIVE_AI_API_KEY=.\+' "$CONFIG/.env" 2>/dev/null || [ -n "${GOOGLE_GENERATIVE_AI_API_KEY:-}" ]; then bien "Clave de Gemini (voz Sulafat)"; else mal "Clave de Gemini (voz Sulafat)" "Añade GOOGLE_GENERATIVE_AI_API_KEY=… en $CONFIG/.env. Sin ella solo funciona la voz masculina"; fi
if [ -f "$SKILL/assets/music/comercial.mp3" ] && [ -f "$SKILL/assets/music/informativo.mp3" ]; then bien "Música de fondo"; else mal "Música de fondo" "Faltan assets/music/comercial.mp3 e informativo.mp3 en la skill"; fi

if command -v claude >/dev/null || ls "$HOME/Library/Application Support/Claude/claude-code" >/dev/null 2>&1; then bien "Claude Code"; else mal "Claude Code" "Instala la app de Claude o el CLI y entra con tu cuenta"; fi

[ $ok = 1 ] && echo "Todo listo. Abre el estudio: node \"$SKILL/studio/server.mjs\"" || exit 1
