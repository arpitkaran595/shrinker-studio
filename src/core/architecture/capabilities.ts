// Shrinker Hardware & Architecture Capability Probe
import { SystemCapabilities } from '../types';

/**
 * Checks supported WebCodecs encoder configurations asynchronously.
 */
async function probeWebCodecsEncoders(): Promise<Record<string, boolean>> {
  const codecProfiles = {
    h264_avc1: 'avc1.42E01E', // H.264 Baseline Profile
    h264_high: 'avc1.640028', // H.264 High Profile
    hevc_h265: 'hev1.1.6.L93.B0', // HEVC / H.265 Main Profile
    vp8: 'vp8',
    vp9: 'vp09.00.10.08', // VP9 Profile 0
    av1: 'av01.0.04M.08', // AV1 Main Profile
  };

  const results: Record<string, boolean> = {};

  if (typeof VideoEncoder === 'undefined') {
    return results;
  }

  for (const [key, codecString] of Object.entries(codecProfiles)) {
    try {
      const support = await VideoEncoder.isConfigSupported({
        codec: codecString,
        width: 1920,
        height: 1080,
        bitrate: 5_000_000,
        framerate: 30,
      });
      results[key] = support.supported || false;
    } catch {
      results[key] = false;
    }
  }

  return results;
}

/**
 * Probes browser system capabilities dynamically.
 */
export async function probeSystemCapabilities(): Promise<SystemCapabilities> {
  const hasVideoDecoder = typeof VideoDecoder !== 'undefined';
  const hasVideoEncoder = typeof VideoEncoder !== 'undefined';
  const hasAudioDecoder = typeof AudioDecoder !== 'undefined';
  const hasAudioEncoder = typeof AudioEncoder !== 'undefined';

  const supportedEncoders = await probeWebCodecsEncoders();

  // Test SharedArrayBuffer & Multi-threading capabilities
  let hasSharedArrayBuffer = false;
  try {
    hasSharedArrayBuffer = typeof SharedArrayBuffer !== 'undefined' && crossOriginIsolated;
  } catch {
    hasSharedArrayBuffer = typeof SharedArrayBuffer !== 'undefined';
  }

  // Test OffscreenCanvas support
  const hasOffscreenCanvas = typeof OffscreenCanvas !== 'undefined';

  // Test WebGL / WebGPU hardware acceleration availability
  let hasHardwareAcceleration = false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    hasHardwareAcceleration = !!gl;
  } catch {
    hasHardwareAcceleration = false;
  }

  // Thread concurrency estimation
  const maxThreads = navigator.hardwareConcurrency || 4;

  // Memory estimation if navigator.deviceMemory is available
  const memoryEstimateMB = (navigator as unknown as { deviceMemory?: number }).deviceMemory
    ? (navigator as unknown as { deviceMemory: number }).deviceMemory * 1024
    : undefined;

  return {
    webCodecs: {
      videoDecoder: hasVideoDecoder,
      videoEncoder: hasVideoEncoder,
      audioDecoder: hasAudioDecoder,
      audioEncoder: hasAudioEncoder,
      supportedEncoders,
    },
    hardwareAcceleration: hasHardwareAcceleration,
    sharedArrayBuffer: hasSharedArrayBuffer,
    webAssemblyMultiThreading: hasSharedArrayBuffer,
    offscreenCanvas: hasOffscreenCanvas,
    maxThreads,
    memoryEstimateMB,
  };
}
