const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const output = path.join(root, 'android-web');
fs.mkdirSync(output, { recursive: true });

for (const file of ['form-192.png', 'form-512.png', 'journal.js', 'rotation.js', 'steps.js', 'native-steps.js']) {
  fs.copyFileSync(path.join(root, file), path.join(output, file));
}

const spreadsheet = path.dirname(require.resolve('xlsx/package.json'));
fs.copyFileSync(path.join(spreadsheet, 'dist', 'xlsx.full.min.js'), path.join(output, 'xlsx.full.min.js'));
fs.copyFileSync(path.join(spreadsheet, 'LICENSE'), path.join(output, 'xlsx-LICENSE.txt'));

const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8')
  .replace(/<link rel="manifest"[^>]*>\r?\n/, '')
  .replace(/<link [^>]*href="https:\/\/fonts\.[^"]+"[^>]*>\r?\n/g, '')
  .replace('https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js', './xlsx.full.min.js');
fs.writeFileSync(path.join(output, 'index.html'), html);
