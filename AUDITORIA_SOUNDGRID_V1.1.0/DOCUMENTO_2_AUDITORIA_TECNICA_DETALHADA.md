# DOCUMENTO 2 — AUDITORIA TÉCNICA DETALHADA
## SoundGrid v1.1.0

**Data:** 25/12/2026  
**Arquivos inspecionados:**
- `package.json` (62 linhas)
- `.github/workflows/release.yml` (30 linhas)
- `src/main/main.js` (891 linhas)
- `src/main/preload.js` (27 linhas)
- `src/renderer/index.html` (429 linhas)
- `src/renderer/styles.css` (1.163 linhas)
- `src/renderer/app.js` (3.073 linhas)
- `README.md`, `STATUS.md`, `DOCUMENTACAO.md`, `PLANO_IMPLEMENTACAO.md`

---

## 1. Arquitetura e Engenharia de Software

### 1.1 Estrutura e Separação de Responsabilidades
- **Main Process (`src/main/main.js` — 891 linhas):** concentra criação de janela, servidor HTTP local para YouTube (`YT_HOST_HTML` embutido como template string), persistência de config, gerenciamento de backups `.json`/`.zip`, indexação de arquivos, diálogos e `autoUpdater`.
- **Preload (`src/main/preload.js` — 27 linhas):** bem enxuto, expõe `window.padApi` com 19 métodos/listeners.
- **Renderer (`src/renderer/app.js` — 3.073 linhas):** **monólito crítico de manutenção**. Mistura estado global (`config`, `activePlayers`, `queueState`, `customOrders`, `playedPadsInSession`), manipulação direta do DOM, motor Web Audio, bridge YouTube, controlador MIDI, busca, drag-and-drop e modais no mesmo arquivo.

### 1.2 Acoplamento, Duplicação e Código Morto
- **Chamada duplicada na inicialização:** em `src/renderer/app.js#L3063-L3065`, `await refreshSavedPlaylistsSelect()` é invocado duas vezes em sequência dentro de `bootstrap()`.
- **Estado volátil não persistido:** `customOrders` (`app.js#L43`) e `queueState.continuous` (`app.js#L47`) vivem apenas em RAM. Ao reiniciar o app, a ordem `#1, #2...` configurada pelo operador desaparece.
- **Concorrência de escrita (`saveConfig`):** `src/main/main.js#L311-L328` grava sempre no mesmo arquivo temporário `${configPath}.tmp` e executa `fs.renameSync(tmpPath, configPath)`. No Windows, chamadas concorrentes disparadas por `input` sliders (volume master, EQ, MIDI CC7) podem colidir no mesmo `.tmp` e lançar `EPERM`/`EBUSY`.
- **Bloqueio de event loop no Main:** `indexFilesInDirectory` (`main.js#L225-L246`) e `listSavedPlaylists` (`main.js#L165-L202`) usam `fs.readdirSync` / `fs.readFileSync` síncronos. Em pastas muito grandes (ex.: raiz de um HD externo com dezenas de milhares de arquivos no relocalizador), a interface e o processo principal travam até a varredura terminar.

---

## 2. Interface e Experiência do Usuário (UX/UI)

- **Pontos positivos:**
  - Grade CSS Grid (`--grid-cols`, `--grid-rows`) aproveita 100% da janela sem rolagem no modo `7×5` e `10×7`.
  - Os três temas (`dark`, `studio`, `contrast`) estão consistentes via variáveis CSS (`styles.css#L1-L37`).
  - Barra de transporte centralizada, `STOP` ao lado de `Pause`, e separação visual clara de `Artist` / `Title`.
- **Problemas identificados:**
  - **Uso de `window.confirm()` nativo:** `app.js#L2300` (`btnDeleteProfile`) e `app.js#L2461` (`btnNewPlaylist`) usam `confirm()` nativo do navegador, que bloqueia a thread do renderer e no Electron/Windows frequentemente causa perda de foco nos inputs seguintes (como `playlistNameInput.focus()` logo após).
  - **Texto da Status Bar impreciso no modo contínuo:** `updateStatusBar()` (`app.js#L1035-L1038`) exibe `"• Última da lista"` mesmo quando `queueState.continuous` está ativo (que na verdade reinicia a lista).
  - **Acessibilidade e estados:** em telas menores (ex.: 1366×768 com escala 125% no Windows), a grade `10×7` (70 pads) reduz a altura de cada pad para ~75px; quando um pad está tocando com barra de progresso + botões + título em 2 linhas, há risco de aperto vertical.
  - **Pad Cue Out sem validação:** `padForm` (`app.js#L2983-L2984`) aceita `cueOut > 0 && cueOut <= cueIn`, o que faz a faixa parar instantaneamente ao dar Play.

---

## 3. Auditoria Especializada de Áudio (Web Audio API & Electron)

### 3.1 Cadeia de Processamento Local
`HTMLAudioElement` → `MediaElementAudioSourceNode` → `GainNode` (por pad) → `DynamicsCompressorNode` (`-2 dB`, ratio `12`) → `BiquadFilterNode` × 3 (`250 Hz`, `1 kHz`, `4 kHz`) → `AnalyserNode` (`fftSize = 256`) → `AudioContext.destination`.

### 3.2 Defeitos e Riscos Encontrados no Áudio
1. **Conflito Ducking × Fade Out (`app.js#L1716, L1785-L1808`):**
   - Em `setPlayerVolume`, há `const duckFactor = player.fadeTimer ? 1 : getDuckMultiplierForTab(player.tabId)`.
   - Quando uma música está atenuada pelo Ducking (ex.: `35%`) e entra em `fadeOutPad` (por exemplo ao clicar em outra faixa ou no crossfade), `player.fadeTimer` passa a existir imediatamente no `setInterval`, fazendo `duckFactor` pular de `0.35` para `1.0`! O resultado é um **aumento súbito e audível de volume** antes de começar a baixar.
2. **Roteamento `setSinkId` ignorado pelo `<audio>` (`app.js#L1622-L1630, L1711`):**
   - `playPad` configura `audio.setSinkId(config.outputDeviceId)` e em seguida conecta `audio` ao `sharedAudioCtx` via `createMediaElementSource(audio)`. Após conectado ao `AudioContext`, o `audio.setSinkId` não tem efeito; tudo depende de `sharedAudioCtx.setSinkId`.
3. **Decodificação integral em RAM no Normalizador (`app.js#L550-L595`):**
   - `fetch(fileUrl)` + `arrayBuffer()` + `decodeAudioData()` decodifica a faixa inteira em PCM na memória do Renderer. Um set de 50 músicas longas (ou arquivos `.wav`/`.flac` grandes) pode consumir **gigabytes de RAM** no `normalizedGainCache` (que não tem política de eviction/LRU). Além disso, se a análise terminar enquanto o usuário já pausou ou iniciou fade, `setPlayerVolume(playerEntry, playerEntry.baseVolume, true)` pode reativar ganho durante o fade.
4. **Race Condition em `playPad` e `stepTrack` (`app.js#L1605-L1630, L1940-L1945`):**
   - `playPad` executa operações `await` (`connectAudioToVu`, `audio.play()`, `ensureYouTubeBridge`). Dois cliques rápidos (ou comando MIDI + mouse) podem disparar duas chamadas concorrentes para o mesmo ou diferentes pads antes de `activePlayers.set(key, ...)` completar, deixando um áudio órfão tocando sem referência em `activePlayers` (impossível de parar com `STOP ALL`!).
5. **YouTube `Cue In` com `setTimeout(..., 900)` (`app.js#L1766-L1771`):**
   - Usa atraso fixo de 900 ms após `postMessage('play')`, causando ~1s de áudio antes do salto e falhando em conexões mais lentas.
6. **VU Meter no YouTube é simulado:**
   - Para YouTube (`app.js#L462-L465`), o VU meter usa função senoidal (`Math.sin`) multiplicada pelo volume — não mede áudio real (limitação esperada de `<iframe>` cross-origin, mas deve estar claro).

---

## 4. Segurança (Electron, Node.js, Conteúdo Externo, Updates e Dependências)

| Achado | Severidade | Evidência | Detalhe Técnico |
| :--- | :---: | :--- | :--- |
| **Injeção / Execução via PowerShell `-Command`** | **CRÍTICO** | `main.js#L211-L223`, `L576-L580`, `L641-L643` | Caminhos do usuário interpolados em string PowerShell executada com `-Command`. |
| **Path Traversal em pacotes `.zip`** | **CRÍTICO** | `main.js#L586-L593` | `p.bundledRelPath` concatenado com `path.join(extractDir, p.bundledRelPath)` sem verificar se permanece dentro de `extractDir` (`path.relative` / `..`). |
| **`postMessage` com wildcard `'*'` e sem checar `origin`** | **ALTO** | `main.js#L285`, `app.js#L315-L365`, `L430`, `L1748` | Comunicação bidirecional aceita mensagens de qualquer origem e envia com `targetOrigin = '*'`. |
| **`sandbox: false` e ausência de CSP / bloqueio de navegação** | **ALTO** | `main.js#L353-L358`, `index.html#L1-L8` | Sem `<meta http-equiv="Content-Security-Policy">` e sem handlers `will-navigate` / `setWindowOpenHandler` na `BrowserWindow`. |
| **Interceptação de `Referer` para YouTube** | **BAIXO** | `main.js#L365-L374` | Altera `Referer` apenas para domínios YouTube/GoogleVideo quando origem é `file://`. Risco baixo, mas deve ser documentado. |
| **Atualizações sem assinatura digital e Draft default** | **ALTO** | `package.json#L17-L21` | Sem certificado Authenticode e sem `"releaseType": "release"`. |
| **Vulnerabilidades em dependências de build** | **MÉDIO** | `npm audit --json` | Vulnerabilidades `moderate` em `@electron/universal`, `app-builder-lib`, `dmg-builder`, `minimatch` (apenas `devDependencies` de empacotamento; `electron-updater` em runtime não reportou críticas no output inspecionado). |

---

## 5. Persistência, MIDI, Compatibilidade Windows e Testes

- **Persistência:** `saveConfig` usa escrita atômica (`.tmp` + `renameSync`), porém sem fila serializada (lock) para evitar colisão entre chamadas simultâneas.
- **MIDI (`app.js#L640-L675`):**
  - Mapeamento fixo (`nota - 36`).
  - **Bug grave de I/O:** `CC7` / `CC1` dispara `masterVolumeEl.dispatchEvent(new Event('input'))`, que executa `await persistConfig()` em **cada evento MIDI** (até dezenas de vezes por segundo ao mover um fader).
  - Não há debounce nem persistência de mapeamento customizado.
- **Windows:**
  - NSIS + Portable x64 configurados. Não há suporte a ARM64.
  - Caminhos longos (>260 chars) podem falhar em versões/configurações sem LongPathsEnabled no PowerShell `Compress-Archive` / `Expand-Archive`.
- **Testes:**
  - **0% de cobertura automatizada.** Não há `vitest`, `jest`, `playwright` ou script de teste.
  - Validação realizada nesta auditoria: `node --check` (passou em `main.js`, `preload.js` e `app.js`) e `npm audit --json`. Testes funcionais de áudio/MIDI/PFL/YouTube em execução contínua não foram executados neste ciclo de auditoria estática (conforme regra de não alterar nem simular).
