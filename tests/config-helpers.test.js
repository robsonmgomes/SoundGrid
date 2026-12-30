const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');

const {
  MAX_PAD_COUNT,
  DEFAULT_PAD_COUNT,
  TAB_IDS,
  createDefaultConfig,
  normalizePadItem,
  stripTransientPadFields,
  slugifyPlaylistId,
  isSafeChildPath,
  buildPlaylistBackupObject,
  parsePlaylistBackupContent,
  normalizeConfig
} = require('../src/main/config-helpers');

test('createDefaultConfig returns valid defaults for all tabs', () => {
  const cfg = createDefaultConfig();
  assert.equal(cfg.padCount, DEFAULT_PAD_COUNT);
  assert.equal(cfg.activeTab, 'musicas');
  assert.equal(cfg.enabledTabs.musicas, true);
  assert.equal(cfg.pflEnabled, true);
  assert.equal(cfg.pflStrictIsolation, true);
  assert.equal(cfg.minimizeToTray, false);
  for (const id of TAB_IDS) {
    assert.equal(cfg.tabs[id].length, MAX_PAD_COUNT);
  }
});

test('normalizePadItem handles YouTube and local file pads safely', () => {
  const yt = normalizePadItem({
    sourceType: 'youtube',
    youtubeId: 'dQw4w9WgXcQ',
    name: 'Rick Astley - Never Gonna Give You Up',
    volume: 1.8,
    cueIn: -5,
    cueOut: 120
  });
  assert.equal(yt.sourceType, 'youtube');
  assert.equal(yt.volume, 1);
  assert.equal(yt.cueIn, 0);
  assert.equal(yt.cueOut, 120);
  assert.equal(yt.missing, false);

  const tmpFile = path.join(os.tmpdir(), `soundgrid-test-${Date.now()}.mp3`);
  fs.writeFileSync(tmpFile, 'fake');
  try {
    const local = normalizePadItem({ filePath: tmpFile, name: 'Teste Local' });
    assert.equal(local.sourceType, 'file');
    assert.equal(local.missing, false);
    assert.ok(local.fileUrl.startsWith('file://'));

    const stripped = stripTransientPadFields(local);
    assert.equal('missing' in stripped, false);
  } finally {
    fs.unlinkSync(tmpFile);
  }

  assert.equal(normalizePadItem(null), null);
  assert.equal(normalizePadItem({ sourceType: 'youtube', youtubeId: '' }), null);
});

test('slugifyPlaylistId normalizes accents and symbols', () => {
  assert.equal(slugifyPlaylistId('Minhas Preferidas 2026!'), 'minhas-preferidas-2026');
  assert.equal(slugifyPlaylistId('   '), 'playlist');
  assert.equal(slugifyPlaylistId('São João & Forró'), 'sao-joao-forro');
});

test('isSafeChildPath blocks Zip-Slip path traversal', () => {
  const base = path.resolve(os.tmpdir(), 'soundgrid-extract');
  assert.equal(isSafeChildPath(base, path.join(base, 'audio', 'track.mp3')), true);
  assert.equal(isSafeChildPath(base, path.join(base, '..', 'evil.exe')), false);
  assert.equal(isSafeChildPath(base, base), false);
});

test('buildPlaylistBackupObject and parsePlaylistBackupContent roundtrip cleanly', () => {
  const backup = buildPlaylistBackupObject(
    {
      tabId: 'musicas',
      playlistName: 'Festa Junina',
      padCount: 70,
      order: [0, 2, 999],
      pads: [
        { sourceType: 'youtube', youtubeId: 'abc12345678', name: 'Quadrilha' },
        null,
        { sourceType: 'youtube', youtubeId: 'xyz12345678', name: 'Forró' }
      ]
    },
    'Fallback'
  );

  assert.equal(backup.app, 'SoundGrid');
  assert.equal(backup.padCount, 70);
  assert.deepEqual(backup.order, [0, 2]);

  const parsed = parsePlaylistBackupContent(JSON.stringify(backup), 'ignored.json');
  assert.equal(parsed.playlistName, 'Festa Junina');
  assert.equal(parsed.padCount, 70);
  assert.deepEqual(parsed.order, [0, 2]);
  assert.equal(parsed.pads[0].youtubeId, 'abc12345678');

  const invalid = parsePlaylistBackupContent(JSON.stringify({ foo: 'bar' }), 'bad');
  assert.ok(invalid.error);
});

test('normalizeConfig clamps out-of-range values and preserves valid settings', () => {
  const cfg = normalizeConfig({
    padCount: 999,
    theme: 'invalid-theme',
    crossfadeSeconds: 99,
    duckingPercent: 5,
    eqBass: 50,
    eqMid: -50,
    pflVolume: 2,
    autoCompactOnRemove: true,
    minimizeToTray: true,
    enabledTabs: { musicas: false, sfx: false, fx: false, trilhas: false, vinhetas: false },
    activeTab: 'vinhetas'
  });

  assert.equal(cfg.padCount, DEFAULT_PAD_COUNT);
  assert.equal(cfg.theme, 'dark');
  assert.equal(cfg.crossfadeSeconds, 3);
  assert.equal(cfg.duckingPercent, 35);
  assert.equal(cfg.eqBass, 12);
  assert.equal(cfg.eqMid, -12);
  assert.equal(cfg.pflVolume, 1);
  assert.equal(cfg.autoCompactOnRemove, true);
  assert.equal(cfg.minimizeToTray, true);
  assert.equal(cfg.enabledTabs.musicas, true);
  assert.equal(cfg.activeTab, 'musicas');
  assert.equal(cfg.masterPan, 0);

  const clampedPan = normalizeConfig({ masterPan: -3 });
  assert.equal(clampedPan.masterPan, -1);
  const clampedPanMax = normalizeConfig({ masterPan: 2.5 });
  assert.equal(clampedPanMax.masterPan, 1);
  const validPan = normalizeConfig({ masterPan: -0.35 });
  assert.equal(validPan.masterPan, -0.35);
});
