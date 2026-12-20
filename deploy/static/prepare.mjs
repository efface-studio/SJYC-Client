import { copyFile, lstat, mkdir, readdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { isPublicAsset } from './worker.ts';

const source = process.argv[2];
if (!source) throw new Error('운영 빌드가 있는 디렉터리를 지정하세요.');
const release = resolve(source);
const output = resolve('.next/edge-static');
const files = [];
for (const dir of ['.next', '.next/static', '.next/static/chunks', '.next/static/media']) {
  if (!(await lstat(join(release, dir))).isDirectory()) throw new Error('일반 빌드 디렉터리가 필요합니다.');
}
for (const group of ['chunks', 'media']) {
  const folder = join(release, '.next/static', group);
  for (const entry of await readdir(folder, { withFileTypes: true })) {
    const path = '/_next/static/' + group + '/' + entry.name;
    if (entry.isFile() && isPublicAsset(path)) files.push({ from: join(folder, entry.name), path });
  }
}
for (const ext of ['.js', '.css', '.woff2']) {
  if (!files.some((file) => file.path.endsWith(ext))) throw new Error('빌드 파일이 부족합니다. ' + ext);
}
// 이전 배포의 파일이나 다른 경로에 있는 파일이 섞이지 않도록 새 디렉터리에서만 준비한다.
await mkdir(resolve('.next'), { recursive: true });
await mkdir(output);
for (const group of ['chunks', 'media'])
  await mkdir(join(output, '_next/static', group), { recursive: true });
for (const file of files) await copyFile(file.from, join(output, file.path));
await writeFile(
  join(output, '_headers'),
  `/_next/static/*
  Cache-Control: public, max-age=31536000, immutable
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  X-Frame-Options: DENY
  Permissions-Policy: camera=(), microphone=(), geolocation=()
`,
);
