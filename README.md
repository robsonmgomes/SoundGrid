# SoundGrid

Player de playlists locais e botoneira (*cartwall*) desktop desenvolvido em **Electron**, com grade configurável (35 ou 70 pads), ordem personalizada e aleatória, modo contínuo, suporte a links do YouTube (somente áudio), equalizador de 3 bandas, normalização de volume, controladora MIDI, temas visuais e backup completo em `.json` ou `.zip`.

## Funcionalidades Principais

- **Grade adaptativa (35 ou 70 quadrados):** alterne entre `7×5` (35 pads) e `10×7` (70 pads) ocupando toda a tela, sem perder os pads já configurados.
- **Arquivos locais e YouTube:**
  - Clique esquerdo em um quadrado vazio para selecionar **um ou vários arquivos** em sequência (`mp3`, `wav`, `ogg`, `m4a`, `flac`, `aac`, `webm`, `opus`).
  - Arraste e solte arquivos do Windows Explorer ou links do YouTube diretamente nos quadrados, ou arraste um quadrado sobre outro para reorganizar.
  - Edite nome, cor (paleta de 36 cores), volume individual, loop, link do YouTube e pontos **Cue In / Cue Out** em `✎`, ou remova direto em `✕`.
  - Bloqueio automático de músicas/links duplicados na mesma aba e relocalizador de pastas movidas.
- **Modos de reprodução:**
  - **Individual**, **Tocar Todos**, **Ordem Personalizada** (clique direito no quadrado), **Ordem Aleatória (Shuffle)**, **Modo Contínuo** (clique direito no Play), **Anterior / Próxima**, **Repetir** e **`Esc` (`STOP ALL`)**.
  - **Modo Bloqueio ao Vivo (`🔓 / 🔒`)**, **Pausa/Retomar (`⏸`)**, indicador de **Já Tocada (`✓`)**, **Pré-escuta no fone (PFL / `🎧`)** com isolamento estrito e controle de volume dedicado, barra de progresso clicável (*seek*) e destaque visual do próximo quadrado (`PRÓX.`).
  - **Realocação automática (`autoCompactOnRemove`):** opção para reorganizar os quadrados seguintes automaticamente ao remover uma faixa no meio da grade.
- **Áudio e Visual:**
  - Barra de volume de precisão (`280px`) com **botão de mutar/desmutar** no ícone de alto-falante + **VU meter digital de 32 LEDs** quadrados.
  - **Minimizar para a bandeja (systray):** opção configurável em *Abas e Sistema* para manter o app aberto na bandeja do Windows ao clicar no `X`.
  - **Crossfade** entre faixas, **Modo Ducking** (atenua músicas ao tocar SFX/FX/Vinhetas), **Equalizador 3 bandas**, **Normalizador de volume**, seleção de dispositivo de saída (`setSinkId` com indicação `[1–2]` / `[3–4]` em interfaces Main/Aux) e 3 **temas visuais**.
  - Atalhos de teclado (`1–0`, `Q–P`, `A–L`), controladora **MIDI** e teclas de mídia.
  - **Logs técnicos diários** em arquivo com acesso rápido pela tela de Configurações (*Abrir pasta de logs*).
- **Backups e Atualizações:**
  - Salve playlists na lista rápida, ou crie novas playlists em 1 clique (`+ Nova`), salve silenciosamente no disquete (ou **Salvar Como** com clique direito), alterne ou exclua playlists na lista rápida (integrada com `Documentos\SoundGrid`) e exporte/importe pacotes completos `.zip` (via `adm-zip` com validação de segurança e barra de progresso).
  - Verificação de atualizações integrada via **GitHub Releases** (`electron-updater`).

## Scripts

```bash
# Instalar dependências
npm install

# Executar em modo de desenvolvimento
npm start

# Executar suíte de testes automatizados (node:test)
npm test

# Gerar instalador NSIS e executável portátil em dist/
npm run build
```

## Documentação

Consulte [DOCUMENTACAO.md](DOCUMENTACAO.md) para detalhes de arquitetura, IPC, formato de arquivos de backup, atalhos e fluxo de release automático no GitHub, e [STATUS.md](STATUS.md) para o status atual (`v1.2.2`).
