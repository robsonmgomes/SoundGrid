const test = require('node:test');
const assert = require('node:assert/strict');

const {
  formatTime,
  padKey,
  pickNonAdjacentColor,
  parseArtistAndTitle,
  findDuplicatePadIndex,
  findDuplicateYouTubeIndex,
  extractYouTubeVideoId,
  formatAudioDeviceLabel
} = require('../src/renderer/modules/helpers');

test('formatTime formats seconds into mm:ss', () => {
  assert.equal(formatTime(0), '0:00');
  assert.equal(formatTime(-3), '0:00');
  assert.equal(formatTime(5.2), '0:06');
  assert.equal(formatTime(125), '2:05');
});

test('parseArtistAndTitle splits track numbering and artist/title', () => {
  assert.deepEqual(parseArtistAndTitle('01 - Calcinha Preta - Manchete dos Jornais'), {
    artist: 'Calcinha Preta',
    title: 'Manchete dos Jornais'
  });
  assert.deepEqual(parseArtistAndTitle('Vinheta Abertura'), {
    artist: '',
    title: 'Vinheta Abertura'
  });
});

test('extractYouTubeVideoId supports watch, youtu.be, shorts, embed, and live URLs', () => {
  assert.equal(extractYouTubeVideoId('https://www.youtube.com/watch?v=dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(extractYouTubeVideoId('https://youtu.be/dQw4w9WgXcQ?t=12'), 'dQw4w9WgXcQ');
  assert.equal(extractYouTubeVideoId('https://youtube.com/shorts/dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(extractYouTubeVideoId('https://music.youtube.com/watch?v=dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(extractYouTubeVideoId('https://example.com/watch?v=dQw4w9WgXcQ'), null);
  assert.equal(extractYouTubeVideoId('not a url'), null);
});

test('formatAudioDeviceLabel appends [1–2] / [3–4] for Main/Aux outputs', () => {
  assert.equal(
    formatAudioDeviceLabel('Main Left/Right (MiniFuse 2)', 'id1'),
    'Main Left/Right (MiniFuse 2) [1–2]'
  );
  assert.equal(
    formatAudioDeviceLabel('Aux Left/Right (MiniFuse 2)', 'id2'),
    'Aux Left/Right (MiniFuse 2) [3–4]'
  );
  assert.equal(
    formatAudioDeviceLabel('Alto-falantes (Realtek)', 'id3'),
    'Alto-falantes (Realtek)'
  );
  assert.equal(formatAudioDeviceLabel('', 'abcdef123456'), 'Dispositivo (abcdef12)');
});

test('duplicate detection finds local and YouTube pads case-insensitively', () => {
  const pads = [
    { sourceType: 'file', filePath: 'C:\\Musicas\\Faixa1.mp3' },
    { sourceType: 'youtube', youtubeId: 'dQw4w9WgXcQ' },
    null
  ];
  assert.equal(findDuplicatePadIndex(pads, 'c:\\musicas\\faixa1.mp3'), 0);
  assert.equal(findDuplicatePadIndex(pads, 'c:\\musicas\\faixa1.mp3', 0), -1);
  assert.equal(findDuplicateYouTubeIndex(pads, 'dQw4w9WgXcQ'), 1);
  assert.equal(findDuplicateYouTubeIndex(pads, 'dQw4w9WgXcQ', 1), -1);
});

test('pickNonAdjacentColor avoids immediate neighbor colors', () => {
  const pads = Array.from({ length: 35 }, () => null);
  pads[0] = { color: '#ff0000' };
  const picked = pickNonAdjacentColor(pads, 1, 35, 70, ['#ff0000', '#00ff00'], () => 0);
  assert.equal(picked, '#00ff00');
  assert.equal(padKey('musicas', 1), 'musicas:1');
});
