import { Composition } from "remotion";
import type { CalculateMetadataFunction } from "remotion";

import { demoStats } from "../shared/demo";
import type { WrappedProps } from "../shared/types";
import { Card, CARD_FRAMES } from "./Card";
import { Promo, PROMO_FRAMES } from "./promo/Promo";
import { Banner, BANNER_FRAMES, BANNER_H, BANNER_W } from "./readme/Banner";
import { FPS, totalDuration } from "./timeline";
import { Wrapped } from "./Wrapped";

const calculateMetadata: CalculateMetadataFunction<WrappedProps> = ({ props }) => ({
  durationInFrames: totalDuration(props.stats),
});

const demo = demoStats(2026);

export const Root = () => (
  <>
    <Composition
      id="wrapped"
      component={Wrapped}
      width={1080}
      height={1920}
      fps={FPS}
      durationInFrames={totalDuration(demo)}
      defaultProps={{ stats: demo } satisfies WrappedProps}
      calculateMetadata={calculateMetadata}
    />
    <Composition
      id="card"
      component={Card}
      width={1080}
      height={1920}
      fps={FPS}
      durationInFrames={CARD_FRAMES}
      defaultProps={{ stats: demo } satisfies WrappedProps}
    />
    <Composition
      id="promo"
      component={Promo}
      width={1920}
      height={1080}
      fps={FPS}
      durationInFrames={PROMO_FRAMES}
      defaultProps={{ stats: demo }}
    />
    <Composition
      id="banner"
      component={Banner}
      width={BANNER_W}
      height={BANNER_H}
      fps={FPS}
      durationInFrames={BANNER_FRAMES}
      defaultProps={{ stats: demo }}
    />
  </>
);
