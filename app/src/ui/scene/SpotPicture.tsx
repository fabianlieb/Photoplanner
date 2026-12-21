// Picture of a shoot: your own reference photo of the spot if there is one, else the drawn light scene.

import { useEffect, useState, type ReactNode } from 'react';
import { getDb } from '../../data/db';
import { listPhotos } from '../../data/photos';
import type { ConditionFacts, Genre, LightWindow, Spot, Text } from '../../engine/types';
import { LightScene } from './LightScene';
import { sceneFor } from './scene';

/** Object URL of the spot's first reference photo. */
export function useSpotPhoto(spotId: string | undefined): string | undefined {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    if (!spotId) return;
    let made: string | undefined;
    let live = true;
    void listPhotos(getDb(), spotId).then(([first]) => {
      if (!first || !live) return;
      made = URL.createObjectURL(first.blob);
      setUrl(made);
    });
    return () => {
      live = false;
      if (made) URL.revokeObjectURL(made);
      setUrl(undefined);
    };
  }, [spotId]);
  return url;
}

export interface PictureShoot {
  spotId: string;
  genre: Genre;
  window: LightWindow;
  facts: ConditionFacts;
  reasons: readonly Text[];
}

function One({ shoot, spot }: { shoot: PictureShoot; spot: Pick<Spot, 'highlights' | 'calmWater'> | undefined }) {
  const photo = useSpotPhoto(shoot.spotId);
  if (photo) return <img src={photo} alt="" />;
  return <LightScene scene={sceneFor({ ...shoot, highlights: spot?.highlights, calmWater: spot?.calmWater })} />;
}

/** One picture, or two side by side for a two-day trip; chips lie on top. */
export function SpotPicture({ shoots, spots, className = 'hero', children }: { shoots: readonly PictureShoot[]; spots: ReadonlyMap<string, Spot>; className?: string; children?: ReactNode }) {
  return (
    <span className={className}>
      <span className="hero-pictures">
        {shoots.map((sh, i) => (
          <span key={i}>
            <One shoot={sh} spot={spots.get(sh.spotId)} />
          </span>
        ))}
      </span>
      {children}
    </span>
  );
}
