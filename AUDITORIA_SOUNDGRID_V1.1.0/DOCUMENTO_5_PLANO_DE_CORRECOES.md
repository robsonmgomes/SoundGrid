# DOCUMENTO 5 — PLANO DE CORREÇÕES
## SoundGrid v1.1.0

As correções abaixo são organizadas por prioridade de risco operacional, segurança e estabilidade, para execução **somente após autorização expressa**.

---

## Fase 1 — Problemas Críticos (Segurança e Integridade de Pacotes)

- **Escopo:**
  1. **V01 / V02:** Remover execução de `powershell.exe -Command` para `.zip` e implementar compactação/extração em Node.js puro (ex.: `adm-zip` ou `yauzl` + `yazl`) com validação estrita de *Path Traversal* (`path.resolve(extractDir, rel).startsWith(extractDir + path.sep)`) e whitelist de extensões de áudio.
- **Dependências:** Nenhuma.
- **Risco de regressão:** Médio (altera fluxo de importação/exportação `.zip`).
- **Critério de conclusão:** Pacote `.zip` com caminhos `../` é rejeitado; pacotes válidos exportam e reimportam sem uso de shell externo.

---

## Fase 2 — Problemas de Alta Prioridade (Áudio, Concorrência, Dados e Updates)

- **Escopo:**
  1. **V05 / V06:** Serializar `saveConfig` com fila de escrita + arquivo `.tmp` único, e aplicar debounce (300 ms) em sliders de volume, EQ e MIDI CC7.
  2. **V07 / V09:** Implementar `playGenerationToken` para eliminar race conditions em `playPad`/`stopAll`/`stepTrack` e corrigir o cálculo de `fadeMultiplier × duckMultiplier` para eliminar saltos de volume no fade durante ducking.
  3. **V08:** Limitar `normalizedGainCache` (máximo 50 entradas LRU) e evitar decodificação integral de arquivos gigantes na RAM.
  4. **V10:** Persistir `customOrders` e `queueState.continuous` em `soundgrid-config.json`.
  5. **V03 / V04:** Adicionar CSP no `index.html`, bloquear `will-navigate` / `setWindowOpenHandler` na `mainWindow` e validar `event.origin` no `postMessage` da bridge YouTube.
  6. **V11:** Adicionar `"releaseType": "release"` em `package.json` (`build.publish`) e atualizar `package-lock.json`.
- **Dependências:** Fase 1 concluída.
- **Risco de regressão:** Médio/Alto (altera motor de áudio e persistência).
- **Critério de conclusão:** Cliques rápidos, `STOP ALL` em meio a crossfade, Ducking + Fade e reinício com ordem personalizada funcionam sem perda de estado nem áudio órfão.

---

## Fase 3 — Melhorias de Desempenho e Estabilidade

- **Escopo:**
  1. Converter `indexFilesInDirectory` e `listSavedPlaylists` para I/O assíncrono (`fs.promises`) para não travar o Main Process.
  2. Desconectar explicitamente `MediaElementAudioSourceNode` ao liberar players e validar desconexão de dispositivos USB/Bluetooth (`devicechange`).
  3. Remover chamada duplicada `refreshSavedPlaylistsSelect()` no `bootstrap()`.
- **Dependências:** Fase 2 concluída.
- **Critério de conclusão:** Varredura de pastas com 10.000+ arquivos não congela a UI; teste de 4+ horas sem crescimento contínuo de RAM.

---

## Fase 4 — Melhorias de Interface e Experiência

- **Escopo:**
  1. Substituir `window.confirm()` por `<dialog>` HTML customizado.
  2. Validar `cueOut > cueIn` no formulário do pad.
  3. Usar `playerVars.start` no YouTube em vez de `setTimeout(900)`.
  4. Ajustar texto de `updateStatusBar()` no modo contínuo e responsividade da grade `10×7` em telas `1366×768`.
- **Critério de conclusão:** Nenhum diálogo nativo bloqueante; Cue In/Out consistente; status bar precisa.

---

## Fase 5 — Evolução do Produto (Pré-v1.2.0)

- **Escopo:**
  1. Modularizar `src/renderer/app.js` em módulos menores (`state.js`, `audio-engine.js`, `youtube-bridge.js`, `midi.js`, `grid-ui.js`).
  2. Implantar suíte mínima de testes automatizados (unitários para parser/config/duplicatas/ordem e E2E com Playwright/Electron).
  3. Adicionar sistema de logs técnicos em arquivo (`userData/logs/`) para diagnóstico pós-evento.
