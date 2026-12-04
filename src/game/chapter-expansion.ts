import type { JumpPad, Platform, Rail, Ramp } from './arena-layout';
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
  return {
    ...chapter,
    layout: {
      ...layout,
      radius: expansion.radius,
      platforms: [...layout.platforms, ...expansion.platforms],
      ramps: [...(layout.ramps ?? []), ...expansion.ramps],
      rails: [...(layout.rails ?? []), ...expansion.rails],
      jumpPads: [...layout.jumpPads, ...(expansion.jumpPads ?? [])],
    },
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
