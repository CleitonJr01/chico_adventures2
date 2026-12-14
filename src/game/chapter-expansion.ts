import type { JumpPad, Platform, Rail, Ramp } from './arena-layout';
import { cableRoutes } from './cable-routes';
import { cityStreets, neighborhoodParkour } from './city-layout';
import type { Chapter, Objective } from './campaign';

export interface ChapterExpansion {
  radius: number;
  platforms: Platform[];
  ramps: Ramp[];
  rails: Rail[];
  jumpPads?: JumpPad[];
  signs: NonNullable<Chapter['art']>['sign'];
  beforeYard: Objective[];
  afterYard: Objective[];
}

export function extendChapter(chapter: Chapter, expansion: ChapterExpansion): Chapter {
  const { layout, objectives, art } = chapter;
  const yard = objectives.findIndex((objective) => objective.checkpoint === 'yard');
  const expanded = {
    ...layout,
    radius: expansion.radius,
    platforms: [...layout.platforms, ...expansion.platforms],
    ramps: [...(layout.ramps ?? []), ...expansion.ramps],
    rails: [...(layout.rails ?? []), ...expansion.rails, ...(cableRoutes[chapter.id] ?? [])],
    jumpPads: [...layout.jumpPads, ...(expansion.jumpPads ?? [])],
  };
  const blocked = [...objectives, ...expansion.beforeYard, ...expansion.afterYard]
    .flatMap((objective) => [objective.at, ...(objective.respawnAt ? [objective.respawnAt] : []),
      ...(objective.roster ?? []).map(({ x, y = 0, z }) => [x, y, z] as const)]);
  const newRoutes = neighborhoodParkour(expanded, [layout.playerSpawn, chapter.guide.point, chapter.secret, ...blocked]);
  expanded.platforms.push(...newRoutes.platforms);
  expanded.ramps.push(...newRoutes.ramps);
  expanded.rails.push(...newRoutes.rails);
  return {
    ...chapter,
    layout: { ...expanded, streets: cityStreets(expanded) },
    objectives: [
      ...objectives.slice(0, yard),
      ...expansion.beforeYard,
      objectives[yard],
      ...expansion.afterYard,
      ...objectives.slice(yard + 1),
    ],
    art: art && { ...art, sign: [...art.sign, ...expansion.signs] },
  };
}
