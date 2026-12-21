// Run from a private directory outside the project. Never commit the resulting files.
import {randomBytes,createHash} from 'node:crypto';
import {writeFile} from 'node:fs/promises';
import {roster} from './access.mjs';
const [level,org]=process.argv.slice(2);
const entries=['owner','viewer','reviewer'].map(role=>({role,org,level,key:randomBytes(32).toString('hex')}));
const records=entries.map(({key,...fields})=>({...fields,digest:createHash('sha256').update(key).digest('hex')}));
roster(records);
const opts={mode:0o600,flag:'wx'};
await writeFile('open-knots-roster.json',JSON.stringify(records,null,2),opts);
for(const entry of entries)await writeFile('open-knots-'+entry.role+'.key',entry.key+'\n',opts);
console.log('Created one private roster and three role keys in the current directory.');
