// Optional, local-only roster. Secrets stay outside the repository.
import {createHash} from 'node:crypto';
export function roster(entries) {
  if (!Array.isArray(entries)||!entries.length) throw Error('A nonempty review roster is required');
  const accounts=new Map();
  for(const {digest,level,org,role} of entries){
    if(typeof digest!=='string'||!/^[a-f0-9]{64}$/.test(digest)||accounts.has(digest)||
      !['owner','reviewer','viewer'].includes(role)||!['church','mission','union'].includes(level)||
      typeof org!=='string'||!/^[a-z][a-z0-9-]{0,39}$/.test(org))throw Error('Invalid review roster');
    accounts.set(digest,{level,org,role,digest});
  }
  return secret=>typeof secret==='string'&&/^[a-f0-9]{64}$/.test(secret)?
    accounts.get(createHash('sha256').update(secret).digest('hex')):null;
}
