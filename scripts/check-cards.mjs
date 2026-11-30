#!/usr/bin/env node
/**
 * data/cards.json 무결성 검사.
 * 실행: npm run check:cards
 * 카드 수(자동) · ID 두 자리 숫자·연속 · 한/영 필드 분리 · 빈 인용 없음 을 보증한다.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const dataPath = join(here, '..', 'data', 'cards.json');
const cards = JSON.parse(readFileSync(dataPath, 'utf8'));

const CATEGORIES = {
  '사랑·결혼': { en: 'Marriage & Love', slug: 'love' },
  '일·커리어': { en: 'Work & Career', slug: 'work' },
  '돈·자산': { en: 'Money & Wealth', slug: 'money' },
  '가족·친구': { en: 'Family & Friends', slug: 'family' },
  '몸·마음': { en: 'Body & Mind', slug: 'body' },
  '나·시간': { en: 'Self & Time', slug: 'self' },
};

const REQUIRED = [
  'id', 'category', 'categoryEn', 'categorySlug', 'title', 'titleEn',
  'storyKo', 'storyEn', 'quoteKo', 'quoteEn', 'quoteAttrKo', 'quoteAttrEn',
  'source', 'sourceEn', 'sourceShortKo', 'sourceShortEn', 'sourceUrl',
  'oneLiner', 'oneLinerEn', 'actionTagsKo', 'actionTagsEn', 'targetAge',
];
const EN_FIELDS = ['categoryEn', 'titleEn', 'storyEn', 'quoteEn', 'quoteAttrEn', 'sourceEn', 'sourceShortEn', 'oneLinerEn'];
const HANGUL = /[가-힣]/;

/** lib/ages.ts 의 1탭 연령 필터와 같은 값. 연령 칩에 빈 칸이 생기지 않도록 검증한다. */
const TARGET_AGES = ['20대·30대', '30대·40대', '40대·50대', '50대·60대', '전 연령'];
const AGE_SEGMENTS = ['20대·30대', '30대·40대', '40대·50대', '50대·60대'];
const AGE_EVERYONE = '전 연령';

const problems = [];
if (cards.length < 1) problems.push('카드가 한 장도 없다');

const ids = new Set();
const titles = new Set();
const titlesEn = new Set();

for (const card of cards) {
  const id = card.id ?? '(없음)';
  if (!/^\d{2,3}$/.test(id)) problems.push(`${id}: ID는 두 자리(100장 이상은 세 자리) 숫자여야 함`);
  if (ids.has(id)) problems.push(`${id}: ID 중복`);
  ids.add(id);

  for (const key of REQUIRED) {
    const value = card[key];
    const empty =
      value === undefined || value === null ||
      (typeof value === 'string' && !value.trim()) ||
      (Array.isArray(value) && value.length === 0);
    if (empty) problems.push(`${id}: 빈 필드 ${key}`);
  }

  const cat = CATEGORIES[card.category];
  if (!cat) problems.push(`${id}: 알 수 없는 카테고리 ${card.category}`);
  else if (card.categoryEn !== cat.en || card.categorySlug !== cat.slug)
    problems.push(`${id}: 카테고리 영문/슬러그 불일치`);

  for (const field of EN_FIELDS) {
    if (typeof card[field] === 'string' && HANGUL.test(card[field]))
      problems.push(`${id}: 영문 필드에 한글 (${field})`);
  }
  for (const tag of card.actionTagsEn ?? []) {
    if (HANGUL.test(tag)) problems.push(`${id}: 영문 태그에 한글 (${tag})`);
  }

  if (titles.has(card.title)) problems.push(`${id}: 한글 제목 중복`);
  if (titlesEn.has(card.titleEn)) problems.push(`${id}: 영문 제목 중복`);
  titles.add(card.title);
  titlesEn.add(card.titleEn);

  if (!TARGET_AGES.includes(card.targetAge))
    problems.push(`${id}: 알 수 없는 targetAge (${card.targetAge ?? '없음'})`);

  if (!/^https:\/\//.test(card.sourceUrl ?? '')) problems.push(`${id}: 출처 URL 형식 오류`);
}

// 연령 필터 칩마다 카드가 한 장 이상 걸려야 한다(빈 칸 방지).
for (const segment of AGE_SEGMENTS) {
  const n = cards.filter((c) => c.targetAge === segment || c.targetAge === AGE_EVERYONE).length;
  if (n === 0) problems.push(`연령 필터 ${segment}: 카드 없음`);
}

// 번호는 01부터 카드 수까지 빈틈없이 이어져야 한다.
const missing = [];
for (let i = 1; i <= cards.length; i += 1) {
  const expectedId = String(i).padStart(2, '0');
  if (!ids.has(expectedId)) missing.push(expectedId);
}
if (missing.length) {
  problems.push(
    `카드 번호가 01–${String(cards.length).padStart(2, '0')} 사이에서 이어지지 않음 (빠진 번호: ${missing.slice(0, 5).join(', ')}${missing.length > 5 ? ' 외' : ''})`,
  );
}

if (problems.length) {
  console.error(`❌ 카드 검증 실패 (${problems.length}건)`);
  for (const p of problems) console.error('  -', p);
  process.exit(1);
}

const lastId = String(cards.length).padStart(2, '0');
const counts = {};
for (const card of cards) counts[card.category] = (counts[card.category] ?? 0) + 1;
console.log(`✅ 카드 ${cards.length}장 · ID 01–${lastId} · 한/영 필드 분리 검증 통과`);
console.log('   ' + Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(' · '));
const ageCounts = {};
for (const card of cards) ageCounts[card.targetAge] = (ageCounts[card.targetAge] ?? 0) + 1;
console.log('   연령 ' + TARGET_AGES.map((age) => `${age} ${ageCounts[age] ?? 0}`).join(' · '));
