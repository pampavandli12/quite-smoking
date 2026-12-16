'use no memo';

import { SvgWidget } from 'react-native-android-widget';
import type { HomeSnapshot } from '@/services/homeSnapshotService';
import { treeSvg } from '@/utils/treeArt';
import type { WidgetPalette } from './theme';

export type WidgetPlant = {
  stage: number;
  thirsty: boolean;
  goodDays: number;
  /** Today's plan target. null without a plan: the usual amount is not a goal. */
  target: number | null;
  /** Such as "3 more to Bush". */
  next: string;
};

// null: the plant could not be read. Every widget then shows its ring instead.
export function toWidgetPlant(snapshot: HomeSnapshot): WidgetPlant | null {
  const model = snapshot.plant?.model;
  if (!model) return null;
  return {
    stage: model.stage.id,
    thirsty: model.state === 'thirsty',
    goodDays: model.goodDays,
    target: snapshot.hasPlan ? snapshot.dailyTarget : null,
    next: model.nextStage
      ? `${model.goodDaysToNext} more to ${model.nextStage.name}`
      : 'Fully grown',
  };
}

export function goodDaysLabel(goodDays: number) {
  return `${goodDays} good day${goodDays === 1 ? '' : 's'}`;
}

export function todayLabel(today: number, target: number | null) {
  return target === null ? `${today} smoked today` : `${today} of ${target} today`;
}

export function PlantImage({
  plant,
  palette,
  size,
}: {
  plant: WidgetPlant;
  palette: WidgetPalette;
  size: number;
}) {
  return (
    <SvgWidget
      svg={treeSvg({ stage: plant.stage, thirsty: plant.thirsty, dark: palette.dark })}
      style={{ width: size, height: size }}
    />
  );
}
