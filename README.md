# SoundGrid

Player de playlists locais e botoneira (*cartwall*) desktop desenvolvido em **Electron**, com grade configurável, ordem personalizada, reprodução aleatória, suporte a links do YouTube (somente áudio) e normalização de volume.

## Funcionalidades

- **Grade adaptativa (35 ou 70 quadrados):** alterne entre `7×5` (35 pads) e `10×7` (70 pads) ocupando toda a tela, sem perder os pads já configurados.
- **Arquivos locais e YouTube:**
  - Clique esquerdo em um quadrado vazio para selecionar **um ou vários arquivos** do computador em sequência (`mp3`, `wav`, `ogg`, `m4a`, `flac`, `aac`, `webm`, `opus`).
  - Arraste e solte arquivos do Windows Explorer ou links do YouTube diretamente nos quadrados.
  - Clique em `✎` para editar nome, cor (paleta de 36 cores), volume individual, loop ou colar um link do YouTube (reprodução somente em áudio oculto quando online).
  - Arraste qualquer quadrado preenchido para reorganizar sua posição na grade.
  - Bloqueio automático de músicas/links duplicados na mesma aba.
- **Modos de reprodução:**
  - **Individual:** clique no quadrado para tocar/parar, com barra de progresso clicável (*seek*), `■` Stop e `↘` Fade.
  - **Tocar Todos:** reproduz os quadrados preenchidos da aba em sequência.
  - **Ordem Personalizada:** clique com o botão direito nos quadrados para definir `#1`, `#2`, `#3`...
  - **Ordem Aleatória (Shuffle):** embaralha os quadrados preenchidos da aba.
  - **Repetir** e **Limpar Ordem**, além do atalho global **`Esc` (`STOP ALL`)**.
- **Controles de áudio e visual:**
  - Barra de volume principal + **VU meter digital** em 16 LEDs quadrados.
  - **Normalizador de volume** opcional em Configurações (`⚙`) para equilibrar faixas locais baixas e altas preservando a dinâmica.
  - **Cores aleatórias** opcionais com algoritmo que evita cores iguais em quadrados vizinhos.
  - **Destaque em negrito** configurável entre *Cantor / Banda* ou *Nome da música*.
  - Seleção de dispositivo de saída (`setSinkId`) e indicador **Online / Offline** (deixando links do YouTube em cinza quando offline).
- **Backup e restauração de playlists:**
  - Nomeie cada playlist diretamente no topo (em maiúsculas) e exporte/importe backups em `.json`.

## Scripts

```bash
# Instalar dependências
npm install

# Executar em modo de desenvolvimento
npm start

# Gerar instalador NSIS e executável portátil em dist/
npm run build
```

## Armazenamento

As músicas locais permanecem nas pastas originais do computador. Configurações, nomes de playlists e mapeamentos dos pads são salvos localmente em:

`%APPDATA%\soundgrid-desktop\soundgrid-config.json`
