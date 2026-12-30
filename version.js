// Pone en sw.js una versión calculada con el contenido de la app. Si no cambia, los celulares no ven la actualización.
const fs = require('fs'), path = require('path'), file = path.join(__dirname, 'sw.js');
const sw = fs.readFileSync(file, 'utf8'), h = require('crypto').createHash('sha256');
for (const f of eval(sw.match(/const FILES = (\[.*?\]);/)[1])) if (f !== './') h.update(fs.readFileSync(path.join(__dirname, f)));
const version = h.digest('hex').slice(0, 10), current = sw.match(/const VERSION = '(.*?)'/)[1];
if (require.main === module) { fs.writeFileSync(file, sw.replace(/const VERSION = '.*?'/, `const VERSION = '${version}'`)); console.log('versión', version); }
module.exports = { version, current };
