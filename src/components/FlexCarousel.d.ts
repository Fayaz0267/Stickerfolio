import type { CSSProperties, ReactElement } from "react";

export type FlexCarouselControl = { setProgress: (progress: number) => void };

export type FlexCarouselItem = { src: string; alt?: string; title?: string; subtitle?: string };

type Props = {
  items?: FlexCarouselItem[];
  preset?: "liquid" | "ribbon" | "vortex" | "arch";
  intro?: "rise" | "bloom" | "spin" | "deal" | "none";
  fit?: "natural" | "portrait" | "square" | "landscape";
  cardHeight?: number;
  /** Widest card as a fraction of the container width (0..1). Caps card height when images are wide. */
  maxCardWidth?: number;
  gap?: number;
  radius?: number;
  lensWidth?: number;
  lensHeight?: number;
  tilt?: number;
  roundness?: number;
  bend?: number;
  reach?: number;
  curl?: "twist" | "rise" | "fall";
  dispersion?: number;
  liquid?: number;
  followCursor?: boolean;
  squeeze?: number;
  focusOnClick?: boolean;
  autoplay?: boolean;
  interval?: number;
  captions?: boolean;
  captureWheel?: boolean;
  onChange?: (index: number, item: FlexCarouselItem) => void;
  onSelect?: (index: number, item: FlexCarouselItem) => void;
  /** Scroll-linked mode: the carousel fills this with setProgress(0..1), first card to last card. */
  controlRef?: { current: FlexCarouselControl | null };
  className?: string;
  style?: CSSProperties;
};

declare const FlexCarousel: (props: Props) => ReactElement;
export default FlexCarousel;