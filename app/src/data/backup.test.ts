import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { GEAR, PROFILE } from '../engine/__fixtures__/scenario';
import type { Spot } from '../engine/types';
import { countData, exportBackup, importBackup } from './backup';
import { PhotoDB } from './db';
import { addPhoto, listPhotos } from './photos';
import { getGear, getProfile, getSpot, listSpots, saveGear, saveProfile, saveSpot, updateSpot } from './repositories';

let n = 0;
const freshDb = () => new PhotoDB(`backup-${++n}`);
const OWN: Spot = { id: 'own-1', name: 'My lake', point: { lat: 47.1, lon: 8.2, elevation: 700 }, walkMinutes: 10, genres: { landscape: { windows: ['sunrise'] } }, own: true, favorite: true, shots: [{ id: 's1', text: 'Jetty at blue hour' }] };
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 250, 0]);

async function filled(): Promise<PhotoDB> {
  const db = freshDb();
  await saveProfile(db, { ...PROFILE, language: 'de' });
  await saveGear(db, GEAR);
  await listSpots(db);
  await saveSpot(db, OWN);
  await updateSpot(db, 'hoernli', { favorite: true, shotCount: 2, shots: [{ id: 's2', text: 'Säntis at 300 mm', done: true }], landmark: { name: 'Säntis', lat: 47.25, lon: 9.34, elevation: 2502 } });
  await addPhoto(db, 'own-1', { blob: new Blob([JPEG], { type: 'image/jpeg' }), width: 8, height: 6 });
  return db;
}
const text = async (db: PhotoDB, photos = true) => JSON.stringify(await exportBackup(db, { photos }));

describe('backup', () => {
  it('restores everything on an empty device', async () => {
    const file = await text(await filled());
    const db = freshDb();
    expect(await importBackup(db, file, 'replace')).toEqual({ ok: true, spots: 1, marked: 1, photos: 1, gear: 5, skipped: 0 });
    expect(await getSpot(db, 'own-1')).toMatchObject({ name: 'My lake', shots: [{ text: 'Jetty at blue hour' }] });
    expect(await getSpot(db, 'hoernli')).toMatchObject({ favorite: true, shotCount: 2, landmark: { name: 'Säntis' }, shots: [{ done: true }] });
    expect(await getGear(db)).toEqual(GEAR);
    expect(await getProfile(db)).toMatchObject({ language: 'de', nightUntil: PROFILE.nightUntil });
    const [photo] = await listPhotos(db, 'own-1');
    expect(new Uint8Array(await photo!.blob.arrayBuffer())).toEqual(JPEG);
    expect(photo!.blob.type).toBe('image/jpeg');
  });

  it('without photos the file has none, and counts say what is there', async () => {
    const db = await filled();
    expect((await exportBackup(db, { photos: false })).photos).toEqual([]);
    expect(await countData(db)).toMatchObject({ ownSpots: 1, markedSpots: 1, photos: 1, photoBytes: JPEG.length, gear: 5 });
  });

  it('merge keeps what is only here; replace removes it', async () => {
    const file = await text(await filled());
    const other: Spot = { ...OWN, id: 'own-9', name: 'Only here' };
    for (const mode of ['merge', 'replace'] as const) {
      const db = freshDb();
      await listSpots(db);
      await saveSpot(db, other);
      await saveGear(db, { bodies: [{ ...GEAR.bodies[0]!, id: 'b9', name: 'Old body' }], lenses: [], accessories: [] });
      await updateSpot(db, 'rigi', { favorite: true });
      await importBackup(db, file, mode);
      expect(!!(await getSpot(db, 'own-9'))).toBe(mode === 'merge');
      expect((await getGear(db)).bodies.some((b) => b.id === 'b9')).toBe(mode === 'merge');
      expect(!!(await getSpot(db, 'rigi'))?.favorite).toBe(mode === 'merge');
      expect(await getSpot(db, 'own-1')).toBeDefined();
    }
  });

  it('a broken or foreign file changes nothing', async () => {
    const db = await filled();
    const before = await text(db);
    expect(await importBackup(db, '{oops', 'replace')).toEqual({ ok: false, error: 'notJson' });
    expect(await importBackup(db, '{"format":"wochenend-planer","version":1}', 'replace')).toEqual({ ok: false, error: 'notBackup' });
    expect(await importBackup(db, '{"format":"photoplanner","version":99}', 'replace')).toEqual({ ok: false, error: 'newer' });
    const after = JSON.parse(await text(db));
    expect({ ...after, exportedAt: '' }).toEqual({ ...JSON.parse(before), exportedAt: '' });
  });

  it('skips bad entries: no script links, no foreign picture types, no overwriting of start-list spots', async () => {
    const b = JSON.parse(await text(await filled()));
    b.spots.push({ ...OWN, id: 'own-2', link: 'javascript:alert(1)' }, { ...OWN, id: 'hoernli', name: 'Hijacked' }, { id: 'own-3' });
    b.photos.push({ ...b.photos[0], id: 'photo-svg', data: 'data:image/svg+xml;base64,PHN2Zy8+' });
    const db = freshDb();
    expect(await importBackup(db, JSON.stringify(b), 'replace')).toMatchObject({ ok: true, spots: 2, photos: 1, skipped: 3 });
    expect((await getSpot(db, 'own-2'))?.link).toBeUndefined();
    expect((await getSpot(db, 'hoernli'))?.name).toBe('Hörnli');
  });
});
