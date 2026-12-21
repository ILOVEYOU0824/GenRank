// dist 폴더 비우기 (fs.rmSync 대신 파일을 하나씩 지움: OneDrive 한글 경로에서 rmSync가 죽는 문제 회피)
import { existsSync, readdirSync, statSync, unlinkSync, rmdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIST = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist');
function empty(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) { empty(p); rmdirSync(p); } else unlinkSync(p);
  }
}
if (existsSync(DIST)) empty(DIST);
