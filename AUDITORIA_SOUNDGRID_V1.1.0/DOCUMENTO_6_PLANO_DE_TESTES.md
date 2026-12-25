# DOCUMENTO 6 — PLANO DE TESTES
## SoundGrid v1.1.0

**Nota de Auditoria:** Atualmente o projeto possui **0 testes automatizados**. Os 14 cenários extremos abaixo constituem o plano obrigatório de validação manual/E2E antes de liberar versão de produção para eventos.

| ID | Cenário | Pré-condições | Procedimento | Resultado Esperado | Critério de Aprovação |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **T01** | Abrir sem músicas | Config limpa / aba vazia | Iniciar o aplicativo | Grade `7×5` vazia carrega sem erros no console | 0 exceções; UI responsiva |
| **T02** | Playlist com arquivos inexistentes | `.json` com paths inválidos | Importar playlist | Pads ausentes exibem `⚠ Arquivo não encontrado` sem travar | App permanece estável; toast informa quantidade |
| **T03** | Grade com 70 quadrados | Modo `10×7` ativo | Preencher 70 pads e alternar `35 ↔ 70` | Todos os 70 pads renderizam sem corte; alternar para 35 preserva pads 36–70 | 0 perda de dados |
| **T04** | Disparos rápidos simultâneos | Múltiplos pads locais | Clicar rapidamente em 10 pads em 2 segundos | Sem áudio órfão após `STOP ALL`; sem sobreposição indevida no modo faixa única | `activePlayers.size === 0` após `STOP ALL` |
| **T05** | `STOP ALL` durante Crossfade | Crossfade ativo (3s) em fila | Aguardar início do crossfade e pressionar `Esc` | Ambas as faixas param imediatamente; fila é cancelada | Silêncio imediato (<50ms) |
| **T06** | Desconexão de saída de áudio | Dispositivo USB/Bluetooth tocando | Desconectar cabo/Bluetooth durante reprodução | App não trava; permite selecionar outra saída ou retomar | Sem crash do Renderer/AudioContext |
| **T07** | Queda de internet durante YouTube | Pad YouTube tocando online | Desabilitar rede Wi-Fi/Cabo | Indicador muda para `Offline`; pads YT ficam cinzas; falha tratada | Sem travamento da fila ou modal travado |
| **T08** | Fechar durante salvamento | Alteração em curso | Acionar slider contínuo / MIDI e fechar janela | `soundgrid-config.json` permanece JSON válido na próxima abertura | `JSON.parse` válido; config íntegra |
| **T09** | Importar ZIP corrompido ou malicioso | Arquivo `.zip` inválido ou com `../` | Importar via botão pasta | Erro amigável exibido; nenhum arquivo gravado fora de `imported-packages` | Rejeição segura sem crash |
| **T10** | Importar JSON inválido | Arquivo `.json` malformado | Importar via botão pasta | Toast de erro exibido; playlist atual preservada | Estado atual intacto |
| **T11** | Mover toda a pasta das músicas | Playlist com arquivos `missing` | Mover pasta no Windows e usar *Relocalizar pasta* | Todos os pads são reconectados e tocam normalmente | `remainingMissing === 0` |
| **T12** | Reconectar controladora MIDI | MIDI ativado | Desconectar e reconectar USB MIDI com app aberto | Controladora volta a disparar pads e CC7 ajusta volume sem travar I/O | Reconexão automática funcional |
| **T13** | Execução prolongada (4+ horas) | Playlist contínua + Normalizador + VU | Deixar tocando por 4h contínuas | Consumo de RAM estabilizado; sem estalos ou atraso de UI | Sem OOM; uso estável |
| **T14** | Atualização preservando dados | Versão instalada (`1.0.0`) + Release publicada | Clicar em *Verificar atualizações* → *Reiniciar e atualizar* | App atualiza para `1.1.0` mantendo pads, playlists e configurações | Dados 100% preservados |
