// puts the signature on the note for everybody. node sign.mjs <client_reference_id from stripe> [2026-12-26]
import fs from 'node:fs';
import { unpack } from './src/pen.js';
const [ref, on = new Date().toLocaleDateString('en-CA')] = process.argv.slice(2), who = unpack(ref);
if (!who) throw new Error('that isn\'t a signature');
const file = new URL('dollar.json', import.meta.url), state = JSON.parse(fs.readFileSync(file, 'utf8'));
delete state.sold; fs.writeFileSync(file, JSON.stringify({ ...state, signature: ref, on }, null, 2) + '\n');
console.log(`signed by ${who.name || 'somebody'} on ${on}, ${who.strokes.length} strokes`);
