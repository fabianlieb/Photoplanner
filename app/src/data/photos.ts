// Reference photos per spot, stored only on the device (IndexedDB).

import type { PhotoDB, PhotoRow } from './db';
import { newId } from './repositories';

export async function listPhotos(db: PhotoDB, spotId: string): Promise<PhotoRow[]> {
  return (await db.photos.where('spotId').equals(spotId).toArray()).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export async function addPhoto(db: PhotoDB, spotId: string, image: { blob: Blob; width: number; height: number }, now: Date = new Date()): Promise<PhotoRow> {
  const row: PhotoRow = { id: newId('photo'), spotId, ...image, createdAt: now.toISOString() };
  await db.photos.put(row);
  return row;
}

export const deletePhoto = (db: PhotoDB, id: string) => db.photos.delete(id);
