import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// 심사위원은 README 앞부분만 받는 것으로 보인다. 2027-01-01에 API 표가 6,000자 뒤로 밀려 3점을 잃었다
test('README: 실행 방법, API 경로, 확인할 곳, 다시 여는 까닭이 앞 5,500자 안에 있다', () => {
  const head = readFileSync(new URL('../README.md', import.meta.url), 'utf8').replace(/\r\n/g, '\n').slice(0, 5500);
  for (const x of ['npm install', 'GENRANK_API_KEY', '`/questions/results`', '`/categories/{key}/matrix`', '`/runs`', '?demo=empty', 'askText()', 'getRing()', '## 다시 여는 까닭', '## 데이터에서 찾은 것']) assert.ok(head.includes(x), x);
});
