import React from "react";
import { Composition } from "remotion";
import { FPS } from "./brand";
import { Video, dimensiones } from "./Video";
import { linea } from "./timeline.js";
import type { VideoJson } from "./tipos";

const vacio: VideoJson = { version: 1, titulo: "", tipo: "comercial", formato: "16:9", voz: "femenina", escenas: [] };

export const Root: React.FC = () => (
  <Composition
    id="Video"
    component={Video as any}
    fps={FPS}
    width={1920}
    height={1080}
    durationInFrames={FPS * 5}
    defaultProps={{ video: vacio }}
    calculateMetadata={({ props }: { props: { video: VideoJson } }) => {
      const { w, h } = dimensiones(props.video);
      const total = props.video.escenas.length ? linea(props.video).total : 5;
      return { width: w, height: h, durationInFrames: Math.max(1, Math.round(total * FPS)) };
    }}
  />
);
