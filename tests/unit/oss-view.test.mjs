import assert from 'node:assert/strict';
import test from 'node:test';
import {
  OSS_DIRECTION_PREVIEW,
  isOssPreviewItem,
  ossPreviewCount,
  ossVisibleItems,
} from '../../lib/oss-view.js';

const order = ['agent', 'skills'];

function row(category, rank) {
  return { category, rank, name: `${category}-${rank}` };
}

const items = [
  ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((rank) => row('skills', rank)),
  ...[1, 2].map((rank) => row('agent', rank)),
];

test('全部方向只数每方向前 3 条', () => {
  assert.equal(OSS_DIRECTION_PREVIEW, 3);
  assert.equal(ossPreviewCount(items, order), 5);
  assert.deepEqual(
    ossVisibleItems(items, 'all', order).map((item) => item.name),
    ['agent-1', 'agent-2', 'skills-1', 'skills-2', 'skills-3'],
  );
});

test('点进方向看到整份方向名单', () => {
  assert.equal(ossVisibleItems(items, 'skills', order).length, 10);
});

test('第 4 名及以后不进入首页和站内搜索用的预览', () => {
  assert.equal(isOssPreviewItem(row('skills', 3)), true);
  assert.equal(isOssPreviewItem(row('skills', 4)), false);
  assert.equal(isOssPreviewItem({ category: 'skills' }), true);
});
