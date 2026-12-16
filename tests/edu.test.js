'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const Edu = require('../src/shared/edu.js');

test('病解：依 Dx 挑解剖圖', () => {
  const id = (dx, sex) => Edu.anatomyFor(dx, sex).id;
  assert.strictEqual(id(''), 'example');
  assert.strictEqual(id('   '), 'example');
  assert.strictEqual(id('xyz unknown'), 'example');
  assert.strictEqual(id('glioblastoma, IDH-wildtype'), 'brain');
  assert.strictEqual(id('nasopharyngeal carcinoma, cT2N1M0'), 'headneck');
  assert.strictEqual(id('left breast invasive ductal carcinoma, pT1cN0'), 'breast');
  assert.strictEqual(id('right lung adenocarcinoma'), 'thorax');
  assert.strictEqual(id('esophageal squamous cell carcinoma'), 'thorax');
  assert.strictEqual(id('hepatocellular carcinoma'), 'abdomen');
  assert.strictEqual(id('prostate adenocarcinoma, cT3aN0M0'), 'pelvis-m');
  assert.strictEqual(id('cervical squamous cell carcinoma'), 'pelvis-f');
  assert.strictEqual(id('rectal adenocarcinoma', 'female'), 'pelvis-f');
  assert.strictEqual(id('rectal adenocarcinoma', 'male'), 'pelvis-m');
  assert.strictEqual(id('rectal adenocarcinoma', ''), 'pelvis-m');
  assert.strictEqual(id('diffuse large B-cell lymphoma'), 'lymph');
  assert.strictEqual(id('multiple myeloma'), 'bone');
  // 轉移優先於原發
  assert.strictEqual(id('lung adenocarcinoma with brain metastases'), 'brain');
  assert.strictEqual(id('breast cancer with bone metastasis, T10'), 'bone');
  assert.strictEqual(id('prostate cancer, metastatic to spine'), 'bone');
  // 不誤判
  assert.strictEqual(id('spindle cell sarcoma of thigh'), 'example');
});

test('病解：預設模具', () => {
  assert.strictEqual(Edu.fixationFor('oral cavity SCC'), 'mask');
  assert.strictEqual(Edu.fixationFor('glioma'), 'mask');
  assert.strictEqual(Edu.fixationFor('prostate adenocarcinoma'), 'mold');
  assert.strictEqual(Edu.fixationFor(''), 'mold');
});

test('病解：內容與圖檔齊全', () => {
  for (const n of Edu.IMAGES) assert.ok(fs.existsSync(path.join(__dirname, '../src/assets/edu', n + '.webp')), n);
  assert.deepStrictEqual(Edu.TECHNIQUES.map((t) => t.id), ['fullbladder', 'emptybladder', 'emptyrectum', 'breath', 'rectalmarker', 'oralcontrast', 'ivcontrast']);
  assert.match(Edu.PLAN.wait, /等待時間以主治醫師說明為主/);
  assert.ok(Edu.TREAT.notes.some((n) => /10 分鐘/.test(n)));
  assert.ok(Edu.TREAT.notes.some((n) => /1–2 週門診/.test(n)));
  assert.match(Edu.TECHNIQUES.find((t) => t.id === 'emptyrectum').text, /在家|軟便/);
  assert.match(Edu.TECHNIQUES.find((t) => t.id === 'fullbladder').text, /^先去小便、排空膀胱後再喝水/);
  assert.match(Edu.SIM_STEPS.find((t) => t.id === 'marks').text, /告知技術師補畫/);
  assert.match(Edu.TREAT.igrt.title, /（自費）$/);
  assert.ok(Edu.IMAGES.includes('s1-mrsim'));
  assert.match(Edu.MRSIM.text, /技術師帶著您和您的專屬模具，到放射科/);
});
