import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { buildArtifacts } from '../../scripts/build-artifacts.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = path.join(ROOT, '.tmp-search-index-test');

test('buildArtifacts expands search index with content types', () => {
  fs.rmSync(OUT, { recursive: true, force: true });
  const { searchIndex } = buildArtifacts(OUT);
  assert.ok(searchIndex.length >= 110, `expected >=110 entries, got ${searchIndex.length}`);

  const types = new Set(searchIndex.map((item) => item.type));
  // 「视频」条目受发布时间窗过滤影响：分支数据陈旧时可能为空，只做条件校验
  for (const expected of ['课程', '资讯', '本地部署', '模型']) {
    assert.ok(types.has(expected), `missing type ${expected}`);
  }
  for (const video of searchIndex.filter((item) => item.type === '视频')) {
    assert.ok(video.external && video.url?.startsWith('http'), `视频条目应为外链: ${video.url}`);
  }

  const course = searchIndex.find((item) => item.type === '课程');
  assert.ok(course?.external && course.url?.startsWith('http'));

  const chatgpt = searchIndex.find((item) => item.label === 'ChatGPT' && item.type === '工具');
  assert.equal(chatgpt?.url, 'tools/chatgpt.html');
  assert.equal(
    searchIndex.filter(
      (item) => item.label === 'ChatGPT' && /hub\.html#hub-compare/i.test(String(item.url || '')),
    ).length,
    0,
    'ChatGPT must not map to hub compare anchor',
  );

  fs.rmSync(OUT, { recursive: true, force: true });
});
