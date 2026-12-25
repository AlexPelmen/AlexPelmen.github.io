'use strict';
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '../memes');
const names = dir => fs.readdirSync(dir,{withFileTypes:true})
  .filter(entry => entry.isFile() && /\.jpe?g$/i.test(entry.name))
  .map(entry => entry.name).sort();
const catalog = {common:names(root),shops:{}};
for (const entry of fs.readdirSync(root,{withFileTypes:true})) {
  if (entry.isDirectory()) catalog.shops[entry.name] = names(path.join(root,entry.name));
}
fs.writeFileSync(path.join(root,'catalog.json'),JSON.stringify(catalog,null,2)+'\n');
console.log('Indexed '+(catalog.common.length+Object.values(catalog.shops).flat().length)+' memes.');
