# Status Atual do Projeto — SoundGrid

**Versão:** `1.2.2`  
**Stack:** Electron `^35.1.5` • `electron-builder` `^26.0.12` • `electron-updater` • HTML/CSS/JS puro  
**Diretório:** `G:\SoundGrid`  
**Repositório:** `https://github.com/robsonmgomes/SoundGrid`

## Concluído

### Base & Identidade (v1.0)
- [x] Identidade atualizada para **SoundGrid** (`package.json`, `main.js`, `index.html`), com migração automática da configuração legada (`pad-player-desktop`).
- [x] Ícone oficial criado (`src/assets/icon.ico` e `src/assets/icon.png` com os 4 quadrados coloridos) e integrado à janela e aos executáveis.
- [x] Janela configurada para iniciar **maximizada**.
- [x] Correção do falso erro `"Erro ao reproduzir ... Verifique se o arquivo ainda existe"` ao parar ou fazer fade de faixas locais.
- [x] Seleção múltipla de arquivos na pasta (preenchendo quadrados em sequência) e bloqueio de duplicatas por aba.
- [x] Reorganização da grade por arrastar e soltar (*drag-and-drop*) entre quadrados, preservando ordem e reprodução ativa.
- [x] Grade dinâmica **35 (`7×5`) ↔ 70 (`10×7`)** ajustada à tela inteira.
- [x] Reprodução de **links do YouTube** (áudio em segundo plano via bridge HTTP local `127.0.0.1` + `autoplay-policy`), com detecção **Online / Offline** e pads em cinza quando offline.
- [x] Controles de playlist com ícones SVG centralizados na tela, incluindo **Ordem Aleatória (Shuffle)**, **Modo Contínuo** (clique direito no Play) e botões **Anterior / Próxima**.
- [x] Barra de reprodução clicável (*seek*) nos quadrados tocando.
- [x] Barra de volume ampliada + **VU meter digital** em 16 LEDs quadrados.
- [x] Paleta expandida para **36 cores** (2×18) + opção de **cores aleatórias sem vizinhos repetidos**.
- [x] Exibição separada de **Cantor/Banda** e **Música**, com destaque em negrito configurável, além de botão rápido `✕` para remover do quadrado.

### Fase 1 (v1.1) — Operação ao Vivo e Fluxo Rápido
- [x] Seletor rápido de playlists salvas (`userData/playlists/*.json`) exibindo o nome da playlist atual.
- [x] Busca / filtro rápido na grade (`Buscar na aba...`).
- [x] Destaque visual do próximo quadrado da fila (`PRÓX.`).
- [x] Atalhos de teclado (`1–0`, `Q–P`, `A–L`) configuráveis.

### Fase 2 (v1.2) — Controle de Áudio Avançado e Nova Tela de Configurações
- [x] Tela de **Configurações** reformulada com menu lateral por seções (*Abas e Sistema*, *Aparência e Grade*, *Reprodução e Fila*, *Áudio e Efeitos*, *Como Usar*).
- [x] **Crossfade** configurável entre faixas nas filas (`1 s`, `2 s`, `3 s`, `5 s`).
- [x] **Cue In / Cue Out** configurável por quadrado (local e YouTube).
- [x] **Modo Ducking** configurável (atenuação automática de Músicas/Trilhas ao tocar SFX/FX/Vinhetas).
- [x] **Equalizador de 3 bandas** (Grave, Médio, Agudo) + **Normalizador de volume** por faixa para arquivos locais.

### Fase 3 (v2.0) — Portabilidade, Hardware, Temas e Auto-Updater
- [x] Pasta automática `Documentos\SoundGrid` para backups, preservando exatamente o nome salvo da playlist.
- [x] Exportação e importação de **pacote completo `.zip`** (com cópia das músicas locais) e barra de progresso/status.
- [x] **Relocalizador de pastas movidas** para reconectar arquivos perdidos em lote.
- [x] **Temas visuais** (*Escuro Clássico*, *Azul Estúdio*, *Alto Contraste*).
- [x] **Suporte a controladora MIDI** (notas `C2+` e `CC7`) e teclas físicas de mídia.
- [x] **Auto-Updater** via `electron-updater` + workflow `.github/workflows/release.yml` para build/publicação automática no GitHub Releases.

### Refinamentos de Interface & Operação ao Vivo (v1.1.0)
- [x] Visual minimalista na barra superior (`STOP` ao lado do `Pause`, `Fade` em Configurações, volume `280px` + VU digital de **32 LEDs**).
- [x] Botão `+ Nova` (limpa grade em 1 clique), botão excluir playlist (`🗑`), lista rápida integrada com `Documentos\SoundGrid` e nomes em maiúsculas.
- [x] **Salvar silencioso** (clique esquerdo) e **Salvar Como** com modal (clique direito no disquete).
- [x] **Modo Bloqueio ao Vivo** (`🔓 / 🔒`), **Pausa/Retomar** (`⏸`), indicador de **Já Tocada** (`✓`) e **Pré-escuta no fone (PFL)** (`🎧` / `Alt + Clique`).
- [x] Relógio em tempo real no rodapé, barra de progresso ao exportar `.zip` e seção **Como Usar** em Configurações.

### Endurecimento, Correções de Auditoria & Evolução (v1.1.1 / Fase 5)
- [x] Substituição de PowerShell por `adm-zip` (Node.js puro) com proteção contra *Path Traversal* e whitelist de extensões na importação `.zip`.
- [x] Segurança Electron: Content Security Policy (CSP), bloqueio de navegação externa (`will-navigate` / `setWindowOpenHandler`) e validação de `event.origin` no `postMessage`.
- [x] Fila serializada de escrita em `saveConfig`, debounce em sliders/MIDI `CC7`, cache LRU (50 faixas / 50 MB) no normalizador e correção do salto de volume Ducking × Fade.
- [x] Persistência de `customOrders` (`#1, #2...`) e `continuousPlay`, tokens anti-race-condition no `playPad`, modal HTML no lugar de `confirm()`, `"releaseType": "release"` no `package.json` e relatórios da auditoria salvos em `AUDITORIA_SOUNDGRID_V1.1.0/`.
- [x] **Realocação automática ao excluir (`autoCompactOnRemove`):** opção em Configurações para reorganizar os quadrados seguintes sem deixar buracos na grade, remapeando `customOrders`, `activePlayers`, `queueState.items` e `playedPadsInSession`.
- [x] **Isolamento estrito do PFL (`pflEnabled`, `pflStrictIsolation`, `pflVolume`):** impede vazamento do PFL na saída principal exigindo saída exclusiva conectada, com controle de volume próprio e rótulos `[1–2]` / `[3–4]` nos seletores de saídas Main/Aux.
- [x] **Logs técnicos em arquivo (`src/main/logger.js`):** gravação diária em `userData/logs/soundgrid-YYYY-MM-DD.log` para diagnóstico de inicialização, erros de processo/renderer, `autoUpdater` e áudio, com botão **Abrir pasta de logs** nas Configurações.
- [x] **Modularização e Testes (`npm test`):** extração de helpers puros para [src/main/config-helpers.js](src/main/config-helpers.js), [src/renderer/modules/helpers.js](src/renderer/modules/helpers.js) e [src/renderer/modules/midi.js](src/renderer/modules/midi.js), além de suíte com 12 testes automatizados em `tests/*.test.js` (`node:test`).
- [x] **Bandeja do Sistema (Systray) e Mute rápido (`v1.2.2`):** opção em Configurações (*Abas e Sistema*) para minimizar para a bandeja do sistema ao clicar no `X` (com menu *Abrir* / *Sair*) e botão de mutar/desmutar no ícone de alto-falante do volume principal.

## Limitações Conhecidas

- **YouTube (`101` / `150`):** vídeos cujo autor/gravadora bloqueou incorporação fora do YouTube não reproduzem no player embutido; nesses casos, recomenda-se usar outro link da música ou o arquivo local.
- **Saída de áudio (`setSinkId`), Equalizador e Normalizador:** aplicam-se apenas aos arquivos locais (`<audio>` / Web Audio API); o áudio do YouTube utiliza o player embutido na saída padrão do sistema.
- **Auto-Updater:** a atualização automática funciona na versão instalada (instalador NSIS); a versão portátil `.exe` requer substituição manual.

## Documentação

- [README.md](README.md) — Visão geral e scripts.
- [DOCUMENTACAO.md](DOCUMENTACAO.md) — Documentação técnica e guia completo da aplicação.
- [PLANO_IMPLEMENTACAO.md](PLANO_IMPLEMENTACAO.md) — Histórico do roadmap implementado.
