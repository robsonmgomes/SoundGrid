(function (root) {
  function createMidiController(deps) {
    let midiAccessRef = null;

    function handleMidiMessage(event) {
      const config = deps.getConfig();
      if (!config?.midiEnabled) return;
      const [status, data1, data2] = event.data || [];
      const cmd = status & 0xf0;

      // Note On (velocity > 0): C2 (36) -> pad 0..visibleCount-1
      if (cmd === 0x90 && data2 > 0) {
        const idx = data1 - 36;
        if (idx >= 0 && idx < deps.getVisiblePadCount()) {
          const tabId = config.activeTab;
          if (!config.tabs[tabId]?.[idx]) return;
          deps.onTriggerPad(tabId, idx);
        }
        return;
      }

      // Control Change: CC7 (Volume) or CC1 (Mod) -> Master Volume
      if (cmd === 0xb0 && (data1 === 7 || data1 === 1)) {
        const pct = Math.round((data2 / 127) * 100);
        deps.onMasterVolumePercent(pct);
      }
    }

    function bindMidiInputs() {
      if (!midiAccessRef) return;
      const names = [];
      for (const input of midiAccessRef.inputs.values()) {
        input.onmidimessage = handleMidiMessage;
        names.push(input.name || 'Dispositivo MIDI');
      }
      deps.onStatusText(
        names.length > 0
          ? `Conectado: ${names.join(', ')} (Notas C2+ disparam pads, CC7 ajusta volume).`
          : 'Nenhum dispositivo MIDI detectado no momento (conecte via USB).'
      );
    }

    async function syncMidiState() {
      const config = deps.getConfig();
      if (!config?.midiEnabled) {
        if (midiAccessRef) {
          for (const input of midiAccessRef.inputs.values()) {
            input.onmidimessage = null;
          }
        }
        deps.onStatusText('Notas MIDI (C2+) disparam quadrados e CC7 controla o volume master.');
        return;
      }
      if (!navigator.requestMIDIAccess) {
        deps.onStatusText('Web MIDI não disponível neste ambiente.');
        return;
      }
      try {
        if (!midiAccessRef) {
          midiAccessRef = await navigator.requestMIDIAccess();
          midiAccessRef.onstatechange = bindMidiInputs;
        }
        bindMidiInputs();
      } catch {
        deps.onStatusText('Permissão ou acesso MIDI indisponível.');
      }
    }

    return { syncMidiState };
  }

  function initMediaSessionKeys({ onNext, onPrevious, onStop }) {
    if (!('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.setActionHandler('nexttrack', onNext);
      navigator.mediaSession.setActionHandler('previoustrack', onPrevious);
      navigator.mediaSession.setActionHandler('stop', onStop);
    } catch {
      // Ignore unsupported mediaSession actions
    }
  }

  root.SGMidi = {
    createMidiController,
    initMediaSessionKeys
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
