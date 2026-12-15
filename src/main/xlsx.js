'use strict';
/* 桌面版：用 Node 的 zlib 壓縮，範本從安裝目錄讀取。邏輯在 ../shared/xlsx.js（網頁版共用） */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const Core = require('../shared/xlsx.js');

const TEMPLATE = path.join(__dirname, '..', 'assets', 'patient_list_template.xlsx');
const codec = { inflate: (b) => zlib.inflateRawSync(b), deflate: (b) => zlib.deflateRawSync(b) };

/** @returns Promise<{ buffer: Buffer, grouped: boolean }> */
async function addPatients(buf, patients) {
  const r = await Core.addPatients(buf || fs.readFileSync(TEMPLATE), patients, codec, !buf);
  return { buffer: Buffer.from(r.buffer), grouped: r.grouped };
}
const existingMrns = (buf) => Core.existingMrns(buf, codec);
const open = (buf) => Core.open(buf, codec);
const readPatients = (buf) => Core.readPatients(buf, codec);
const updatePatients = async (buf, edits) => ({ buffer: Buffer.from((await Core.updatePatients(buf, edits, codec)).buffer) });

module.exports = { addPatients, existingMrns, open, readPatients, updatePatients, TEMPLATE, codec };
