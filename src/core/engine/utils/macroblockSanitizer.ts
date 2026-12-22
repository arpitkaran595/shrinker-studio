/**
 * Utility to sanitize video dimensions for hardware and software video encoders.
 * Hardware encoders (e.g. NVENC, QuickSync, Apple VideoToolbox) require widths and heights
 * to be even numbers (divisible by 2 or 16).
 */

export interface Dimension {
  width: number;
  height: number;
}

/**
 * Ensures width and height are even integers (divisible by 2 or 16) while preserving aspect ratio.
 */
export function sanitizeDimensions(
  sourceWidth: number,
  sourceHeight: number,
  targetWidth: number = 0,
  targetHeight: number = 0,
  alignmentMultiple: number = 2
): Dimension {
  let finalWidth = sourceWidth;
  let finalHeight = sourceHeight;

  // If custom target resolution is requested
  if (targetWidth > 0 && targetHeight > 0) {
    finalWidth = targetWidth;
    finalHeight = targetHeight;
  } else if (targetWidth > 0) {
    // Scale height proportionally
    finalWidth = targetWidth;
    finalHeight = Math.round((sourceHeight * targetWidth) / sourceWidth);
  } else if (targetHeight > 0) {
    // Scale width proportionally
    finalHeight = targetHeight;
    finalWidth = Math.round((sourceWidth * targetHeight) / sourceHeight);
  }

  // Enforce alignment multiple (e.g. divisible by 2 or 16)
  finalWidth = Math.max(alignmentMultiple, Math.floor(finalWidth / alignmentMultiple) * alignmentMultiple);
  finalHeight = Math.max(alignmentMultiple, Math.floor(finalHeight / alignmentMultiple) * alignmentMultiple);

  return {
    width: finalWidth,
    height: finalHeight,
  };
}

/**
 * Calculates target video bitrate based on target size or target percent compression mode.
 */
export function calculateTargetBitrateBps(
  durationSeconds: number,
  targetSizeMB?: number,
  targetPercent?: number,
  originalFilesizeBytes?: number,
  audioBitrateKbps: number = 128
): number {
  const audioBitrateBps = audioBitrateKbps * 1000;

  if (targetSizeMB && targetSizeMB > 0 && durationSeconds > 0) {
    const totalBits = targetSizeMB * 8 * 1024 * 1024;
    const totalBitrateBps = totalBits / durationSeconds;
    const videoBitrateBps = totalBitrateBps - audioBitrateBps;
    return Math.max(100_000, Math.round(videoBitrateBps)); // Floor at 100 kbps
  }

  if (targetPercent && targetPercent > 0 && originalFilesizeBytes && originalFilesizeBytes > 0 && durationSeconds > 0) {
    const targetSizeBytes = originalFilesizeBytes * (targetPercent / 100);
    const totalBits = targetSizeBytes * 8;
    const totalBitrateBps = totalBits / durationSeconds;
    const videoBitrateBps = totalBitrateBps - audioBitrateBps;
    return Math.max(100_000, Math.round(videoBitrateBps));
  }

  // Default balanced fallback: 2.5 Mbps for 1080p
  return 2_500_000;
}
