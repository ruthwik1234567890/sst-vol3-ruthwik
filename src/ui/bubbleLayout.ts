export type TailSide = 'left' | 'right' | 'bottom';

export interface BubblePosition {
  left: number;
  top: number;
  tailSide: TailSide;
}

export const BUBBLE_VIEWPORT_MARGINS = {
  marginX: 24,
  topMargin: 72,
  bottomMargin: 32,
  rightRailReserve: 88,
} as const;

export const FACE_EXCLUSION_OFFSET = {
  left: -58,
  right: 58,
  top: -12,
  bottom: 130,
} as const;

function clamp(value: number, min: number, max: number): number {
  if (max < min) return min;
  return Math.max(min, Math.min(max, value));
}

export function overlapsFaceExclusion(
  left: number,
  top: number,
  width: number,
  height: number,
  anchorX: number,
  anchorY: number,
): boolean {
  const faceLeft = anchorX + FACE_EXCLUSION_OFFSET.left;
  const faceRight = anchorX + FACE_EXCLUSION_OFFSET.right;
  const faceTop = anchorY + FACE_EXCLUSION_OFFSET.top;
  const faceBottom = anchorY + FACE_EXCLUSION_OFFSET.bottom;

  return (
    left < faceRight &&
    left + width > faceLeft &&
    top < faceBottom &&
    top + height > faceTop
  );
}

/**
 * Computes a clamped comic-bubble position that stays within viewport safe margins,
 * avoids the right-edge chapter rail, and never overlaps the speaker's face exclusion box.
 */
export function computeBubblePosition(
  anchorX: number,
  anchorY: number,
  bubbleWidth: number,
  bubbleHeight: number,
  viewportW: number,
  viewportH: number,
  indexInAct: number,
  preferredSide?: 'left' | 'right' | 'above',
): BubblePosition {
  const { marginX, topMargin, bottomMargin, rightRailReserve } = BUBBLE_VIEWPORT_MARGINS;
  const minLeft = marginX;
  const maxLeft = Math.max(minLeft, viewportW - rightRailReserve - bubbleWidth);
  const minTop = topMargin;
  const maxTop = Math.max(minTop, viewportH - bottomMargin - bubbleHeight);

  const sideGap = 14;
  const faceHalfW = Math.abs(FACE_EXCLUSION_OFFSET.left); // 58
  const rightSideLeft = anchorX + faceHalfW + sideGap;
  const leftSideLeft = anchorX - faceHalfW - sideGap - bubbleWidth;
  const preferredTop = anchorY - bubbleHeight * 0.72 - 16;
  const aboveTop = anchorY + FACE_EXCLUSION_OFFSET.top - sideGap - bubbleHeight;
  const belowTop = anchorY + FACE_EXCLUSION_OFFSET.bottom + sideGap;
  const centeredLeft = anchorX - bubbleWidth * 0.5;

  const preferLeft =
    preferredSide === 'left'
      ? true
      : preferredSide === 'right'
        ? false
        : indexInAct % 2 === 1;
  const roomRight = viewportW - rightRailReserve - (anchorX + faceHalfW + sideGap);
  const roomLeft = anchorX - faceHalfW - sideGap - marginX;

  const sideOrder: Array<{ left: number; top: number }> =
    preferredSide === 'left'
      ? [
          { left: leftSideLeft, top: preferredTop },
          { left: rightSideLeft, top: preferredTop },
        ]
      : preferredSide === 'right'
        ? [
            { left: rightSideLeft, top: preferredTop },
            { left: leftSideLeft, top: preferredTop },
          ]
        : preferLeft || roomLeft > roomRight + 40
          ? [
              { left: leftSideLeft, top: preferredTop },
              { left: rightSideLeft, top: preferredTop },
            ]
          : [
              { left: rightSideLeft, top: preferredTop },
              { left: leftSideLeft, top: preferredTop },
            ];

  const candidates: Array<{ left: number; top: number }> =
    preferredSide === 'above'
      ? [
          { left: centeredLeft, top: aboveTop },
          ...sideOrder,
          { left: centeredLeft, top: belowTop },
          { left: minLeft, top: minTop },
          { left: maxLeft, top: minTop },
          { left: minLeft, top: maxTop },
          { left: maxLeft, top: maxTop },
        ]
      : [
          ...sideOrder,
          { left: centeredLeft, top: aboveTop },
          { left: centeredLeft, top: belowTop },
          { left: minLeft, top: minTop },
          { left: maxLeft, top: minTop },
          { left: minLeft, top: maxTop },
          { left: maxLeft, top: maxTop },
        ];

  let chosenLeft = clamp(candidates[0].left, minLeft, maxLeft);
  let chosenTop = clamp(candidates[0].top, minTop, maxTop);

  for (const candidate of candidates) {
    const clampedLeft = clamp(candidate.left, minLeft, maxLeft);
    const clampedTop = clamp(candidate.top, minTop, maxTop);
    if (!overlapsFaceExclusion(clampedLeft, clampedTop, bubbleWidth, bubbleHeight, anchorX, anchorY)) {
      chosenLeft = clampedLeft;
      chosenTop = clampedTop;
      break;
    }
  }

  let tailSide: TailSide = 'bottom';
  if (chosenLeft + bubbleWidth <= anchorX - 10) {
    tailSide = 'right';
  } else if (chosenLeft >= anchorX + 10) {
    tailSide = 'left';
  } else {
    tailSide = 'bottom';
  }

  return {
    left: Math.round(chosenLeft),
    top: Math.round(chosenTop),
    tailSide,
  };
}
