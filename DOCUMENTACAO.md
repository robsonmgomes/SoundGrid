# Documentação Técnica e Manual — SoundGrid

## 1. Arquitetura do Projeto

O **SoundGrid** é uma aplicação desktop construída com **Electron** (`contextIsolation: true`, `nodeIntegration: false`) dividida em três camadas:

| Camada | Arquivo | Responsabilidade |
| :--- | :--- | :--- |
| **Main Process** | [src/main/main.js](src/main/main.js), [src/main/config-helpers.js](src/main/config-helpers.js), [src/main/logger.js](src/main/logger.js) | Janela principal maximizada, bloqueio de navegação externa, escrita serializada/atômica de configuração, normalização/validação testável, logs diários em arquivo, diálogos nativos, servidor HTTP local para bridge do YouTube (`127.0.0.1`), exportação/importação `.json` e `.zip` (`adm-zip` com proteção *Path Traversal*), relocalização assíncrona de pastas e `autoUpdater`. |
| **Preload** | [src/main/preload.js](src/main/preload.js) | Expõe a API segura `window.padApi` via `contextBridge` (incluindo `webUtils.getPathForFile`, `openLogsFolder` e `logEvent`). |
| **Renderer** | [src/renderer/index.html](src/renderer/index.html), [src/renderer/styles.css](src/renderer/styles.css), [src/renderer/app.js](src/renderer/app.js), [src/renderer/modules/helpers.js](src/renderer/modules/helpers.js), [src/renderer/modules/midi.js](src/renderer/modules/midi.js) | Interface minimalista em grade dinâmica (`7×5` / `10×7`), pipeline Web Audio (Gain, Limiter, EQ 3 bandas, Analyser/VU 32 LEDs), pré-escuta PFL com isolamento estrito, realocação automática ao excluir, Live Lock, player YouTube via `postMessage`, filas, temas e MIDI modularizado. |
| **Testes & CI** | [tests/config-helpers.test.js](tests/config-helpers.test.js), [tests/renderer-helpers.test.js](tests/renderer-helpers.test.js), [src/assets/icon.ico](src/assets/icon.ico), [.github/workflows/release.yml](.github/workflows/release.yml) | Suíte de testes automatizados (`npm test` via `node:test`), ícone multi-resolução e workflow de build/release automático no GitHub Actions. |

---

## 2. Armazenamento e Pastas

- **Configuração principal:** `%APPDATA%\soundgrid-desktop\soundgrid-config.json` (escrita atômica serializada via `.tmp` único + `renameSync`, incluindo `customOrders` e `continuousPlay`). Caso exista configuração antiga em `%APPDATA%\pad-player-desktop\pad-player-config.json`, ela é migrada automaticamente na primeira abertura.
- **Playlists rápidas:** `%APPDATA%\soundgrid-desktop\playlists\*.json`.
- **Pasta de Backups do usuário:** `Documentos\SoundGrid` (criada automaticamente ao iniciar o app; usada como destino padrão para `.json` e `.zip`).
- **Logs técnicos:** `%APPDATA%\soundgrid-desktop\logs\soundgrid-YYYY-MM-DD.log` (acessível pelo botão **Abrir pasta de logs** nas Configurações).
- **Pacotes `.zip` importados:** extraídos em `%APPDATA%\soundgrid-desktop\imported-packages\`.

---

## 3. Pipeline de Áudio (Web Audio API)

Todos os arquivos locais (`<audio>`) são conectados ao grafo compartilhado em `ensureSharedAudioGraph()`:

```
<audio> ──▶ GainNode (volume + normalização + ducking + fade)
                │
                ▼
      DynamicsCompressorNode (limiter de segurança -2 dB)
                │
                ▼
      EQ 3 Bandas (lowshelf 250 Hz → peaking 1 kHz → highshelf 4 kHz)
                │
                ▼
          AnalyserNode (VU meter 16 LEDs) ──▶ AudioContext.destination
```

- **Normalizador:** decodifica a faixa via `decodeAudioData`, mede o RMS ignorando trechos silenciosos e aplica ganho entre `0.35×` e `2.8×` (com cache em memória por caminho de arquivo).
- **Ducking:** quando um pad das abas `SFX`, `FX` ou `Vinhetas` está tocando e a opção está ativa, pads das abas `Músicas` e `Trilhas` são atenuados para o percentual configurado (`20%`, `35%`, `50%` ou `70%`).

---

## 4. Integração YouTube

Como o renderer roda em `file://`, a YouTube IFrame API rejeitaria a origem (`erro 152`). Para resolver isso:
1. O `main.js` inicia um servidor HTTP local em `127.0.0.1` (porta aleatória) servindo a página oculta do player.
2. O `app.js` carrega essa página em um `<iframe>` oculto (`#yt-players-host`) e controla reprodução, volume, `seekTo` e `Cue In/Out` via `postMessage`.
3. O `main.js` define `autoplay-policy = no-user-gesture-required` e ajusta o cabeçalho `Referer` quando necessário.
4. Quando o computador está sem internet (`navigator.onLine === false`), os quadrados com links do YouTube ficam automaticamente em cinza.

---

## 5. Atalhos de Teclado e MIDI

- **Teclado (quando habilitado e fora de campos de texto/modais):**
  - Pads `01`–`10`: `1 2 3 4 5 6 7 8 9 0`
  - Pads `11`–`20`: `Q W E R T Y U I O P`
  - Pads `21`–`29`: `A S D F G H J K L`
  - Parar tudo (`STOP ALL`): `Esc`
- **Controladora MIDI (Web MIDI API, quando ativada em Configurações):**
  - `Note On` a partir da nota `36` (`C2`): dispara/para o pad correspondente (`nota - 36`).
  - `Control Change` `CC 7` (ou `CC 1`): ajusta o volume master (`0..127` → `0%..100%`).
- **Modo Bloqueio ao Vivo (`🔓 / 🔒`):** impede arrastar, editar (`✎`), excluir (`✕`), limpar ordem e criar nova playlist durante apresentações.
- **Pré-escuta no fone (PFL):** permite ouvir faixas locais em uma segunda saída de áudio configurada em **Configurações → Áudio e Efeitos** via ícone `🎧` ou `Alt + Clique`.
- **Salvar vs Salvar Como:** clique esquerdo no disquete salva silenciosamente em `Documentos\SoundGrid\<Nome>.json` + lista rápida; clique direito abre o modal **Salvar Playlist Como**.
- **Teclas de mídia do teclado:** `Next`, `Previous` e `Stop` integradas via `navigator.mediaSession`.

---

## 6. Contratos IPC (`window.padApi`)

| Canal IPC | Função |
| :--- | :--- |
| `config:load` / `config:save` | Carrega e salva `soundgrid-config.json`. |
| `dialog:pick-audio` / `file:to-metadata` | Seleção simples ou múltipla de arquivos e leitura de metadados. |
| `playlist:export` / `playlist:export-zip` / `playlist:import` | Exportação e importação de backups `.json` e pacotes `.zip`. |
| `playlists:list` / `playlists:save-named` / `playlists:load-named` / `playlists:delete-named` | Gerenciamento da lista rápida de playlists salvas. |
| `files:relocate-folder` | Varre uma pasta e reconecta pads com `missing: true`. |
| `yt:get-host-url` | Retorna a URL local `http://127.0.0.1:<porta>/yt-player.html`. |
| `updater:get-version` / `updater:check` / `updater:install` | Consulta versão, verifica/baixa atualizações no GitHub Releases e reinicia para instalar. |

---

## 7. Publicação e Atualização Automática

Para publicar uma nova versão com atualização automática nos clientes instalados:
1. Atualize `"version"` em `package.json` (ex.: `"1.1.0"`).
2. Faça commit e crie a tag correspondente:
   ```bash
   git tag v1.1.0
   git push origin main --tags
   ```
3. O workflow `.github/workflows/release.yml` compila automaticamente no Windows e publica o instalador NSIS, o executável portátil e o `latest.yml` na aba **Releases** do GitHub.
