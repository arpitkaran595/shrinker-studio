// Video Metadata Inspector & Canvas Thumbnail Extractor
import { VideoMetadata, VideoContainerFormat, VideoCodecType } from '../types';
import { privacyManager } from '../security/privacy';

export interface InspectionResult {
  metadata: VideoMetadata;
  thumbnailUrl: string;
  isNativelyPlayable: boolean;
}

/**
 * Extracts container format from filename extension cleanly.
 */
export function detectContainerFormat(filename: string): VideoContainerFormat {
  const ext = filename.split('.').pop()?.toLowerCase() || '';
  const knownFormats: Record<string, VideoContainerFormat> = {
    mp4: 'mp4',
    m4v: 'mp4',
    mov: 'mov',
    qt: 'mov',
    mkv: 'mkv',
    avi: 'avi',
    webm: 'webm',
    flv: 'flv',
    wmv: 'wmv',
    '3gp': '3gp',
    ogv: 'ogv',
    ogg: 'ogv',
    gif: 'gif',
    mpeg: 'mpeg',
    mpg: 'mpeg',
    mts: 'mts',
    m2ts: 'm2ts',
    ts: 'ts',
  };

  return knownFormats[ext] || 'mp4';
}

/**
 * Guesses video codec based on container and MIME type hints.
 */
export function detectVideoCodec(format: VideoContainerFormat, fileType: string): VideoCodecType {
  if (format === 'webm') return 'vp9';
  if (format === 'mp4' || format === 'mov') {
    if (fileType.includes('h265') || fileType.includes('hevc')) return 'h265';
    return 'h264';
  }
  if (format === 'mkv') return 'h264';
  if (format === 'avi') return 'mpeg4';
  if (format === 'mpeg') return 'mpeg2';
  return 'h264';
}

/**
 * Calculates simplified aspect ratio string (e.g. "16:9", "4:3", "9:16").
 */
export function calculateAspectRatio(width: number, height: number): string {
  if (!width || !height) return '16:9';

  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  const divisor = gcd(width, height);
  const num = width / divisor;
  const den = height / divisor;

  // Common standard ratios rounding
  const ratioFloat = width / height;
  if (Math.abs(ratioFloat - 1.7777) < 0.05) return '16:9';
  if (Math.abs(ratioFloat - 0.5625) < 0.05) return '9:16';
  if (Math.abs(ratioFloat - 1.3333) < 0.05) return '4:3';
  if (Math.abs(ratioFloat - 1.0) < 0.05) return '1:1';

  return `${num}:${den}`;
}

async function detectExactFps(videoEl: HTMLVideoElement): Promise<number> {
  if (!('requestVideoFrameCallback' in HTMLVideoElement.prototype)) return 30;

  const container = document.createElement('div');
  container.style.cssText = 'position:fixed;top:-9999px;left:-9999px;width:1px;height:1px;opacity:0;pointer-events:none;z-index:-9999;';
  container.appendChild(videoEl);
  document.body.appendChild(container);

  return new Promise((resolve) => {
    const times: number[] = [];
    const timer = setTimeout(() => {
      cleanup();
      resolve(30);
    }, 1000);

    function cleanup() {
      clearTimeout(timer);
      videoEl.pause();
      if (container.parentNode) container.parentNode.removeChild(container);
    }

    const cb = (_now: number, meta: { mediaTime: number }) => {
      times.push(meta.mediaTime);
      if (times.length >= 8) {
        cleanup();
        const diffs: number[] = [];
        for (let i = 1; i < times.length; i++) {
          const d = times[i] - times[i - 1];
          if (d > 0.002) diffs.push(d);
        }
        if (diffs.length > 0) {
          const avg = diffs.reduce((a, b) => a + b, 0) / diffs.length;
          const calculatedFps = Math.round(1 / avg);
          console.log(`[Shrinker FPS Detector] Measured frame rate: ${calculatedFps} FPS (avg delta: ${(avg * 1000).toFixed(2)}ms)`);
          resolve(calculatedFps >= 15 && calculatedFps <= 240 ? calculatedFps : 30);
          return;
        }
        resolve(30);
        return;
      }
      videoEl.requestVideoFrameCallback(cb);
    };

    videoEl.currentTime = 0;
    videoEl.playbackRate = 1.0;
    videoEl.play().then(() => {
      videoEl.requestVideoFrameCallback(cb);
    }).catch(() => {
      cleanup();
      resolve(30);
    });
  });
}

/**
 * Performs high-speed client-side video inspection using HTML5 Video + OffscreenCanvas.
 */
export async function inspectVideoFile(file: File): Promise<InspectionResult> {
  const objectUrl = privacyManager.createTrackedObjectUrl(file);
  const containerFormat = detectContainerFormat(file.name);

  return new Promise<InspectionResult>((resolve) => {
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;

    const timeoutId = setTimeout(() => {
      privacyManager.revokeObjectUrl(objectUrl);
      const fallbackMetadata: VideoMetadata = {
        filename: file.name,
        filesize: file.size,
        format: containerFormat,
        videoCodec: detectVideoCodec(containerFormat, file.type),
        audioCodec: 'aac',
        duration: 0,
        width: 1920,
        height: 1080,
        fps: 30,
        bitrate: Math.round((file.size * 8) / 10),
        hasAudio: true,
        aspectRatio: '16:9',
      };
      resolve({
        metadata: fallbackMetadata,
        thumbnailUrl: '',
        isNativelyPlayable: false,
      });
    }, 4000);

    video.onloadedmetadata = async () => {
      const width = video.videoWidth || 1920;
      const height = video.videoHeight || 1080;
      const duration = video.duration || 0;
      const fps = await detectExactFps(video);
      const bitrate = duration > 0 ? Math.round((file.size * 8) / duration) : 0;
      const aspectRatio = calculateAspectRatio(width, height);

      const hasAudio = (video as unknown as { webkitAudioDecodedByteCount?: number }).webkitAudioDecodedByteCount !== undefined
        ? (video as unknown as { webkitAudioDecodedByteCount: number }).webkitAudioDecodedByteCount > 0
        : true;

      // Seek to 10% mark for thumbnail capture
      const seekTime = Math.min(1.0, duration * 0.1);
      video.currentTime = seekTime;

      video.onseeked = () => {
        clearTimeout(timeoutId);
        let thumbnailUrl = '';

        try {
          const canvas = document.createElement('canvas');
          canvas.width = Math.min(640, width);
          canvas.height = Math.round((canvas.width * height) / width);
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            thumbnailUrl = canvas.toDataURL('image/jpeg', 0.8);
          }
        } catch {
          thumbnailUrl = '';
        }

        privacyManager.revokeObjectUrl(objectUrl);

        const metadata: VideoMetadata = {
          filename: file.name,
          filesize: file.size,
          format: containerFormat,
          videoCodec: detectVideoCodec(containerFormat, file.type),
          audioCodec: 'aac',
          duration,
          width,
          height,
          fps,
          bitrate,
          hasAudio,
          aspectRatio,
        };

        resolve({
          metadata,
          thumbnailUrl,
          isNativelyPlayable: true,
        });
      };
    };

    video.onerror = () => {
      clearTimeout(timeoutId);
      privacyManager.revokeObjectUrl(objectUrl);

      // Provide robust fallback metadata for non-native containers (MKV, AVI, FLV, MTS)
      const fallbackMetadata: VideoMetadata = {
        filename: file.name,
        filesize: file.size,
        format: containerFormat,
        videoCodec: detectVideoCodec(containerFormat, file.type),
        audioCodec: 'aac',
        duration: 0,
        width: 1920,
        height: 1080,
        fps: 30,
        bitrate: Math.round((file.size * 8) / 10),
        hasAudio: true,
        aspectRatio: '16:9',
      };

      resolve({
        metadata: fallbackMetadata,
        thumbnailUrl: '',
        isNativelyPlayable: false,
      });
    };

    video.src = objectUrl;
  });
}
