// 저장소의 파일과 빌드한 화면 파일(dist)에 API 키 모양 글자가 없는지. 로컬 비밀 파일은 커밋되지 않으므로 열지 않는다
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const SKIP = new Set(['node_modules', '.git', '.wrangler', 'samples', 'video', 'graphify-out']);
const TEXT = /\.(js|jsx|mjs|json|html|css|md|yml|toml|xml|txt|svg|py)$/;
function* files(dir) {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name) || /^\.(dev\.vars|env)/.test(name)) continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) yield* files(path);
    else if (TEXT.test(name)) yield path;
  }
}
const KEY = /grk_[A-Za-z0-9]{8,}|KakaoAK\s+[0-9a-f]{16,}/;

test('저장소와 빌드한 화면에 API 키가 없다', () => {
  const all = [...files('.')];
  assert.ok(all.length > 80, `읽은 파일 ${all.length}개`);
  assert.deepEqual(all.filter((path) => KEY.test(readFileSync(path, 'utf8'))), []); // 걸리면 파일 이름만 보인다
});
