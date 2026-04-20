const fs = require('fs');
const html = fs.readFileSync('index.html', 'utf8');
const js = fs.readFileSync('script.js', 'utf8');
const idsInJs = [...js.matchAll(/document\.getElementById\(['"]([^'"]+)['"]\)/g)].map(m => m[1]);
const missing = idsInJs.filter(id => !html.includes('id=\"' + id + '\"') && !html.includes('id=\'' + id + '\''));
console.log('Missing IDs:', [...new Set(missing)]);
