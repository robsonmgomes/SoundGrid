const fs = require('fs');
const path = require('path');

let logsDir = '';

function initLogger(userDataPath) {
  logsDir = path.join(userDataPath, 'logs');
  if (!fs.existsSync(logsDir)) {
    fs.mkdirSync(logsDir, { recursive: true });
  }
  return logsDir;
}

function getLogsDir() {
  return logsDir;
}

function getTodayLogFile() {
  const dateStr = new Date().toISOString().slice(0, 10);
  return path.join(logsDir, `soundgrid-${dateStr}.log`);
}

function writeLog(level, scope, message, meta = null) {
  if (!logsDir) return;
  try {
    const ts = new Date().toISOString();
    const metaStr = meta ? ` | ${typeof meta === 'string' ? meta : JSON.stringify(meta)}` : '';
    const line = `[${ts}] [${String(level || 'INFO').toUpperCase()}] [${scope}] ${message}${metaStr}\n`;
    fs.appendFile(getTodayLogFile(), line, 'utf8', () => {});
  } catch {
    // Never throw from logger
  }
}

module.exports = {
  initLogger,
  getLogsDir,
  writeLog
};
