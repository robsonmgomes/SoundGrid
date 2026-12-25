# DOCUMENTO 3 — MATRIZ DE FUNCIONALIDADES
## SoundGrid v1.1.0

| Funcionalidade | Status Real | Evidência no Código | Problema Identificado | Criticidade | Recomendação |
| :--- | :--- | :--- | :--- | :---: | :--- |
| Grade 35 (`7×5`) e 70 (`10×7`) | Implementada e funcional | `main.js#L11-L12`, `app.js#L1159-L1168` | Em telas menores (768p) com 70 pads, altura fica apertada. | BAIXO | Ajustar altura mínima/compactação de fonte em media queries. |
| Seleção múltipla de arquivos | Implementada e funcional | `main.js#L422-L438`, `app.js#L1443-L1486` | Nenhum bloqueante. | — | Manter. |
| Drag-and-drop Explorer e Reorganização | Implementada e funcional | `app.js#L1265-L1375` | Reorganização faz swap; se `liveLock` ativo bloqueia corretamente. | — | Manter. |
| Bloqueio de duplicatas por aba | Implementada e funcional | `app.js#L229-L249` | Verifica apenas na aba atual (aceitável por design). | — | Opcional: opção de checar globalmente. |
| 36 cores + aleatórias sem vizinhos iguais | Implementada e funcional | `app.js#L17-L24, L174-L212` | Nenhum. | — | Manter. |
| Persistência da grade e configurações | Implementada com defeitos | `main.js#L311-L328` | `.tmp` fixo sem fila de escrita pode colidir em chamadas simultâneas. | ALTO | Serializar escritas com fila assíncrona e `.tmp` único. |
| Play / Stop / Pause / Retomar | Implementada com defeitos | `app.js#L1605-L1850` | Race condition em cliques rápidos por `await` antes de registrar em `activePlayers`. | ALTO | Implementar lock/cancelamento por slot antes dos `await`. |
| Anterior / Próxima (`stepTrack`) | Implementada com defeitos | `app.js#L1930-L1982` | Limpa `activePlayers` sem aguardar ou cancelar promessas `playPad` em curso. | ALTO | Usar token de geração (`playToken`) para abortar inicializações obsoletas. |
| Ordem personalizada (`#1, #2...`) | Implementada parcialmente | `app.js#L43, L1495-L1507` | **Não persiste** em `soundgrid-config.json`; perde-se ao fechar o app. | ALTO | Persistir `customOrders` por aba no `config`. |
| Modo Contínuo e Shuffle | Implementada parcialmente | `app.js#L47, L1860-L1905` | `queueState.continuous` não é persistido; `updateStatusBar` não reflete modo contínuo. | MÉDIO | Persistir `continuous` no `config` e corrigir texto da barra de status. |
| Fade Out / Crossfade | Implementada com defeitos | `app.js#L1665-L1675, L1785-L1808` | Conflito `Ducking × Fade` gera salto de volume no início do fade; clique rápido no crossfade pode duplicar avanço. | ALTO | Capturar volume efetivo no início do fade e travar transições concorrentes. |
| Cue In / Cue Out | Implementada com defeitos | `app.js#L1635-L1660, L1766-L1771` | Sem validação `cueOut > cueIn`; no YouTube usa `setTimeout(900)` impreciso. | MÉDIO | Validar no formulário e usar `playerVars.start` no YouTube. |
| Seek na barra de progresso | Implementada e funcional | `app.js#L597-L622` | Nenhum bloqueante. | — | Manter. |
| STOP ALL (`Esc`) | Implementada e funcional | `app.js#L1830-L1840, L3015-L3030` | Se houver `playPad` em `await` pendente, ele pode iniciar após `stopAll()`. | ALTO | Invalidar `playToken` global em `stopAll()`. |
| Indicador de Já Tocadas (`✓`) | Implementada e funcional | `app.js#L37, L1215-L1221` | Apenas por sessão (conforme especificado). | — | Manter. |
| Criação / Edição / Exclusão / Lista rápida de Playlists | Implementada com defeitos | `main.js#L165-L220, L695-L750`, `app.js#L860-L920` | Uso de `confirm()` nativo; falha de foco após `confirm()`. | MÉDIO | Substituir `confirm()` por modal HTML assíncrono. |
| Backup `.json` e Pacote `.zip` | Implementada com defeitos | `main.js#L454-L660` | Vulnerabilidade de interpolação PowerShell e falta de proteção contra Path Traversal no `.zip`. | CRÍTICO | Trocar PowerShell por lib JS (`jszip`/`adm-zip`) e validar caminhos. |
| Relocalizador de pastas movidas | Implementada e funcional (com ressalva) | `main.js#L225-L246, L662-L693` | Varredura síncrona bloqueia o Main Process em pastas gigantes. | MÉDIO | Converter `indexFilesInDirectory` para assíncrono (`fs.promises`). |
| YouTube (áudio oculto + Online/Offline) | Implementada e funcional (com limitações do YouTube) | `main.js#L365-L450`, `app.js#L380-L435` | `postMessage('*', ...)` sem checar `origin`; vídeos com bloqueio `101/150` dependem do autor. | ALTO | Restringir `origin` no `postMessage`. |
| VU Meter 32 LEDs | Implementada e funcional (parcial p/ YT) | `app.js#L438-L505` | Real para locais; simulado por senoide para YouTube. | BAIXO | Documentar claramente no UI/manual. |
| Equalizador 3 bandas | Implementada e funcional (locais) | `app.js#L507-L535` | Aplica-se só a arquivos locais. | — | Manter. |
| Normalizador automático | Implementada com defeitos | `app.js#L550-L595` | Decodifica arquivo inteiro em RAM sem limite de cache (risco de OOM em sessões longas). | ALTO | Limitar cache (LRU) e analisar em chunks/Worker ou limitar tamanho máximo. |
| Ducking | Implementada com defeitos | `app.js#L537-L555` | Conflita com `fadeOutPad`. | ALTO | Unificar cálculo de ganho com `fadeMultiplier` separado. |
| Pré-escuta PFL (2ª saída) | Implementada e funcional (locais) | `app.js#L795-L843` | Apenas para arquivos locais (corretamente avisado para YT). | — | Manter. |
| Atalhos de teclado (`1-0, Q-P, A-L`) | Implementada e funcional | `app.js#L3015-L3045` | Ignora corretamente inputs/modais. | — | Manter. |
| Controladora MIDI | Implementada parcialmente / com defeito | `app.js#L640-L685` | Nota fixa `C2=36`, sem mapeamento persistente, e `CC7` dispara `persistConfig()` dezenas de vezes/seg. | ALTO | Aplicar debounce no save do volume e permitir mapeamento configurável. |
| Live Lock | Implementada e funcional | `app.js#L770-L785, L1245-L1325` | Bloqueia edição/arraste/exclusão; permite troca de aba/play/stop. | — | Manter. |
| Auto-Updater (`electron-updater`) | Implementada com defeito de config | `package.json#L17-L21`, `main.js#L380-L418` | Falta `"releaseType": "release"` (gera Draft invisível) e falta assinatura digital. | ALTO | Adicionar `releaseType: "release"` e planejar certificado. |
