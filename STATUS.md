# Status Atual do Projeto — SoundGrid

**Versão:** `1.0.0`  
**Stack:** Electron `^35.1.5` • `electron-builder` `^26.0.12` • HTML/CSS/JS puro  
**Diretório:** `G:\SoundGrid`

## Concluído

- [x] Identidade atualizada para **SoundGrid** (`package.json`, `main.js`, `index.html`), com migração automática da configuração legada (`pad-player-desktop`).
- [x] Janela configurada para iniciar **maximizada**.
- [x] Correção do falso erro `"Erro ao reproduzir ... Verifique se o arquivo ainda existe"` ao parar ou fazer fade de faixas locais.
- [x] Seleção múltipla de arquivos na pasta (preenchendo quadrados em sequência) e bloqueio de duplicatas por aba.
- [x] Reorganização da grade por arrastar e soltar (*drag-and-drop*) entre quadrados, preservando ordem e reprodução ativa.
- [x] Grade dinâmica **35 (`7×5`) ↔ 70 (`10×7`)** ajustada à tela inteira.
- [x] Reprodução de **links do YouTube** (áudio em segundo plano via bridge HTTP local `127.0.0.1` + `autoplay-policy`), com detecção **Online / Offline** e pads em cinza quando offline.
- [x] Controles de playlist com ícones SVG centralizados na tela, incluindo **Ordem Aleatória (Shuffle)**.
- [x] Barra de reprodução clicável (*seek*) nos quadrados tocando.
- [x] Barra de volume ampliada + **VU meter digital** em 16 LEDs quadrados.
- [x] **Normalizador de volume** opcional por faixa para arquivos locais (RMS + limitador suave em `-2 dB`).
- [x] Paleta expandida para **36 cores** (2×18) + opção de **cores aleatórias sem vizinhos repetidos**.
- [x] Exibição separada de **Cantor/Banda** e **Música**, com destaque em negrito configurável, além de botão rápido `✕` para remover do quadrado.
- [x] Nome editável da playlist no topo + exportação/importação de backup `.json`.
- [x] Ícone oficial criado (`src/assets/icon.ico` e `src/assets/icon.png` com os 4 quadrados coloridos) e integrado à janela e aos executáveis.
- [x] Repositório publicado no GitHub (`https://github.com/robsonmgomes/SoundGrid`, branch `main`).
- [x] Instalador NSIS (`dist/SoundGrid Setup 1.0.0.exe`) e executável portátil (`dist/SoundGrid 1.0.0.exe`) compilados com o novo ícone (versões antigas removidas).

## Limitações Conhecidas

- **YouTube (`101` / `150`):** vídeos cujo autor/gravadora bloqueou incorporação fora do YouTube não reproduzem no player embutido; nesses casos, recomenda-se usar outro link da música ou o arquivo local.
- **Saída de áudio (`setSinkId`) e Normalizador:** aplicam-se apenas aos arquivos locais (`<audio>` / Web Audio API); o áudio do YouTube utiliza o player embutido na saída padrão do sistema.

## Próximos Passos

- Consultar o roadmap detalhado em [PLANO_IMPLEMENTACAO.md](PLANO_IMPLEMENTACAO.md) para iniciar a **Fase 1 (v1.1)**:
  - Seletor rápido de playlists salvas (perfis/eventos)
  - Busca / filtro rápido na grade
  - Destaque visual do próximo quadrado da fila
  - Atalhos de teclado por quadrado
