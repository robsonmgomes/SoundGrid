# Plano de Implementação — SoundGrid (Roadmap)

Este documento reúne o plano de evolução do **SoundGrid** após a conclusão da `v1.0.0`, organizado por prioridades para facilitar a retomada em futuras sessões de desenvolvimento.

---

## Fase 1 — v1.1 (Operação ao Vivo e Fluxo Rápido)

Foco em agilidade durante o uso contínuo e organização de playlists sem depender do explorador de arquivos a todo momento.

1. **Seletor rápido de playlists salvas (Perfis / Eventos)**
   - **Objetivo:** permitir salvar e alternar entre múltiplas playlists (ex.: *Melhores*, *Pagode*, *Forró*, *Casamento*) direto de um menu/dropdown discreto no topo ou na barra de abas, armazenadas em `userData/playlists/*.json` (mantendo também a exportação/importação manual).
   - **Arquivos:** `src/main/main.js` (handlers IPC `playlists:list`, `playlists:save-named`, `playlists:load-named`), `src/main/preload.js`, `src/renderer/index.html`, `src/renderer/app.js`.

2. **Busca / Filtro rápido na grade**
   - **Objetivo:** campo discreto para filtrar/destacar quadrados na aba atual pelo nome do cantor/banda ou da música (especialmente útil no modo de 70 quadrados).
   - **Arquivos:** `src/renderer/index.html`, `src/renderer/styles.css`, `src/renderer/app.js`.

3. **Destaque visual do próximo quadrado da fila**
   - **Objetivo:** destacar sutilmente (borda/badge `PRÓX.`) qual quadrado será reproduzido em seguida nos modos *Tocar Todos*, *Ordem Personalizada* e *Ordem Aleatória*.
   - **Arquivos:** `src/renderer/styles.css`, `src/renderer/app.js`.

4. **Atalhos de teclado por quadrado**
   - **Objetivo:** mapear teclas (`1–9`, `Q–P`, etc.) configuráveis ou fixas por posição para disparar pads instantaneamente.
   - **Arquivos:** `src/renderer/app.js`, `src/renderer/index.html`, `src/main/main.js`.

---

## Fase 2 — v1.2 (Controle de Áudio Avançado)

Foco em transições profissionais e acabamento sonoro para arquivos locais (via Web Audio API).

1. **Crossfade entre faixas nas filas**
   - **Objetivo:** iniciar o fade-in da próxima música nos últimos `N` segundos da música atual nos modos de reprodução em sequência.
   - **Arquivos:** `src/main/main.js` (`crossfadeSeconds` na config), `src/renderer/index.html`, `src/renderer/app.js`.

2. **Cue In / Cue Out (Ponto de início e fim por quadrado)**
   - **Objetivo:** permitir definir no modal de edição (`✎`) o segundo inicial e o segundo final de reprodução de cada faixa (local e YouTube).
   - **Arquivos:** `src/main/main.js`, `src/renderer/index.html`, `src/renderer/app.js`.

3. **Modo Ducking (Atenuar música ao tocar vinheta/SFX)**
   - **Objetivo:** ao disparar um pad nas abas `SFX`, `FX` ou `Vinhetas`, reduzir suavemente o volume dos pads tocando em `Músicas`/`Trilhas` e restaurar ao finalizar.
   - **Arquivos:** `src/main/main.js` (`duckingEnabled`, `duckingPercent`), `src/renderer/index.html`, `src/renderer/app.js`.

4. **Equalizador de 3 bandas (Grave / Médio / Agudo)**
   - **Objetivo:** filtros `BiquadFilterNode` encadeados no barramento de áudio local (`sharedLimiter`) controláveis nas Configurações.
   - **Arquivos:** `src/main/main.js`, `src/renderer/index.html`, `src/renderer/app.js`.

---

## Fase 3 — v2.0 (Portabilidade, Hardware e Temas)

1. **Relocalizador de pastas movidas**
   - **Objetivo:** detectar arquivos com `missing: true` e permitir apontar uma nova pasta raiz para reconectar todos os atalhos quebrados em lote.
   - **Arquivos:** `src/main/main.js`, `src/main/preload.js`, `src/renderer/app.js`.

2. **Exportação de pacote completo (ZIP com cópia das músicas)**
   - **Objetivo:** opção opcional ao salvar backup para copiar os arquivos de áudio locais junto do `.json` para uso em outro computador.
   - **Arquivos:** `src/main/main.js`, `package.json` (dependência de compactação ou PowerShell `Compress-Archive` no Windows).

3. **Temas visuais**
   - **Objetivo:** seletor de tema em Configurações (*Escuro Clássico*, *Alto Contraste*, *Azul Estúdio*).
   - **Arquivos:** `src/renderer/styles.css`, `src/renderer/index.html`, `src/renderer/app.js`.

4. **Suporte a controladora MIDI / teclas de mídia**
   - **Objetivo:** mapear botões/faders MIDI via Web MIDI API para disparar quadrados e controlar o volume master.
   - **Arquivos:** `src/renderer/app.js`, `src/renderer/index.html`.
