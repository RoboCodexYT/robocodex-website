#!/usr/bin/env node
// catch-up importer for when the youtube feed is down or videos were missed.
// takes yt-dlp json lines: node scripts/import-videos.mjs out.jsonl shorts-ids.txt
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { inferCategory, readJson, writeIfChanged } from './lib/feed-utils.mjs';

const dataFile = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'data', 'videos.json');
const [jsonl, shortsFile] = process.argv.slice(2);
const shorts = new Set((await readFile(shortsFile, 'utf8')).split('\n').map((l) => l.split('|')[0]));
const saved = await readJson(dataFile, { videos: [] });
const byId = new Map(saved.videos.map((v) => [v.id, v]));

for (const line of (await readFile(jsonl, 'utf8')).split('\n').filter(Boolean)) {
  const v = JSON.parse(line);
  if (v.availability && v.availability !== 'public') continue;
  const publishedAt = v.timestamp
    ? new Date(v.timestamp * 1000).toISOString()
    : `${v.upload_date.slice(0, 4)}-${v.upload_date.slice(4, 6)}-${v.upload_date.slice(6)}T12:00:00.000Z`;
  byId.set(v.id, {
    ...byId.get(v.id),
    id: v.id,
    youtubeId: v.id,
    title: v.title,
    description: v.description || '',
    date: publishedAt.split('T')[0],
    publishedAt,
    format: shorts.has(v.id) ? 'short' : 'video',
    views: v.view_count || 0,
    category: inferCategory(v.title, v.description || ''),
    source: 'youtube',
  });
}
const videos = [...byId.values()].sort((a, b) => new Date(b.publishedAt || b.date) - new Date(a.publishedAt || a.date));
await writeIfChanged(dataFile, 'videos', videos, { source: 'youtube' });
console.log(`${videos.length} videos in the library`);
