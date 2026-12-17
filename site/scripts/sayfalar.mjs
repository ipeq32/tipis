import { mkdirSync, writeFileSync } from 'node:fs';
import { sayfa } from '../src/sayfa.mjs';

const kok = new URL('../public/', import.meta.url);
for (const [dil, dosya] of Object.entries({ tr: 'index.html', en: 'en/index.html' })) {
  const hedef = new URL(dosya, kok);
  mkdirSync(new URL('.', hedef), { recursive: true });
  writeFileSync(hedef, sayfa(dil));
  console.log(`${dil}: public/${dosya}`);
}
