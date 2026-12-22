// Comprehensive Engine Verification Test Suite
import { sanitizeDimensions, calculateTargetBitrateBps } from '../engine/utils/macroblockSanitizer';
import { detectContainerFormat, calculateAspectRatio } from '../inspector/videoInspector';
import { calculateBatchMetrics } from '../queue/ProgressTracker';
import { probeSystemCapabilities } from '../architecture/capabilities';
import { QueueItem } from '../types';

export interface TestResult {
  name: string;
  passed: boolean;
  message: string;
}

export class EngineTestSuite {
  public static async runAllTests(): Promise<TestResult[]> {
    const results: TestResult[] = [];

    // Test 1: System Capability Probe Test
    try {
      const caps = await probeSystemCapabilities();
      const passed = typeof caps.maxThreads === 'number' && caps.maxThreads > 0;
      results.push({
        name: 'System Capability Probe Test',
        passed,
        message: passed
          ? `Capabilities detected: ${caps.maxThreads} Cores, SharedArrayBuffer: ${caps.sharedArrayBuffer}`
          : 'Failed to probe system specs',
      });
    } catch (e) {
      results.push({ name: 'System Capability Probe Test', passed: false, message: String(e) });
    }

    // Test 2: Macroblock Resolution Sanitizer Test (Odd resolution alignment)
    try {
      const dim = sanitizeDimensions(1919, 1079, 0, 0, 2);
      const passed = dim.width % 2 === 0 && dim.height % 2 === 0 && dim.width === 1918 && dim.height === 1078;
      results.push({
        name: 'Macroblock Resolution Alignment Test',
        passed,
        message: passed
          ? `Successfully aligned 1919x1079 -> ${dim.width}x${dim.height}`
          : `Unexpected alignment output: ${dim.width}x${dim.height}`,
      });
    } catch (e) {
      results.push({ name: 'Macroblock Resolution Alignment Test', passed: false, message: String(e) });
    }

    // Test 3: Container Format Extension Detector Test
    try {
      const formats = ['video.mp4', 'clip.mkv', 'raw.avi', 'recording.mov', 'web.webm'];
      const detected = formats.map(detectContainerFormat);
      const passed = detected[0] === 'mp4' && detected[1] === 'mkv' && detected[2] === 'avi' && detected[3] === 'mov' && detected[4] === 'webm';
      results.push({
        name: 'Container Extension Parser Test',
        passed,
        message: passed
          ? `Parsed formats correctly: ${detected.join(', ')}`
          : `Parsing mismatch: ${detected.join(', ')}`,
      });
    } catch (e) {
      results.push({ name: 'Container Extension Parser Test', passed: false, message: String(e) });
    }

    // Test 4: Aspect Ratio Calculation Test
    try {
      const ratio169 = calculateAspectRatio(1920, 1080);
      const ratio43 = calculateAspectRatio(1024, 768);
      const ratio11 = calculateAspectRatio(1080, 1080);
      const passed = ratio169 === '16:9' && ratio43 === '4:3' && ratio11 === '1:1';
      results.push({
        name: 'Aspect Ratio Classifier Test',
        passed,
        message: passed
          ? `Calculated Ratios: 1920x1080=${ratio169}, 1024x768=${ratio43}, 1080x1080=${ratio11}`
          : 'Ratio mismatch',
      });
    } catch (e) {
      results.push({ name: 'Aspect Ratio Classifier Test', passed: false, message: String(e) });
    }

    // Test 5: Target Bitrate Calculation Test
    try {
      const bps = calculateTargetBitrateBps(60, 25, undefined, undefined, 128); // 25MB over 60 seconds
      const passed = bps > 0 && bps < 10_000_000;
      results.push({
        name: 'Target Bitrate Calculator Test',
        passed,
        message: passed
          ? `Target Bitrate for 25MB 60s video: ${(bps / 1000).toFixed(0)} kbps`
          : `Bitrate calculation error: ${bps}`,
      });
    } catch (e) {
      results.push({ name: 'Target Bitrate Calculator Test', passed: false, message: String(e) });
    }

    // Test 6: Batch Progress Metrics Test
    try {
      const mockItems: QueueItem[] = [
        {
          id: '1',
          file: new File([''], 'test.mp4', { type: 'video/mp4' }),
          metadata: null,
          settings: {} as never,
          status: 'completed',
          outputFilesize: 500,
          progress: { percentage: 100 } as never,
          addedAt: Date.now(),
        },
      ];
      const metrics = calculateBatchMetrics(mockItems);
      const passed = metrics.totalTasks === 1 && metrics.completedTasks === 1;
      results.push({
        name: 'Batch Metrics Tracker Test',
        passed,
        message: passed ? 'Batch metrics computed accurately' : 'Metrics mismatch',
      });
    } catch (e) {
      results.push({ name: 'Batch Metrics Tracker Test', passed: false, message: String(e) });
    }

    return results;
  }
}
