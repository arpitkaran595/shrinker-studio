// Performance & Memory Leak Audit Manager
import { privacyManager } from '../security/privacy';

export interface MemoryReport {
  usedJSHeapSizeMB?: number;
  totalJSHeapSizeMB?: number;
  jsHeapSizeLimitMB?: number;
  activeBlobUrlsCount: number;
  isMemoryHealthy: boolean;
}

export class MemoryAuditor {
  /**
   * Generates a snapshot audit report of current browser RAM & Blob URL allocation.
   */
  public static generateMemoryReport(): MemoryReport {
    let usedJSHeapSizeMB: number | undefined;
    let totalJSHeapSizeMB: number | undefined;
    let jsHeapSizeLimitMB: number | undefined;

    // Chrome/Edge performance.memory API
    const perfMemory = (performance as unknown as {
      memory?: {
        usedJSHeapSize: number;
        totalJSHeapSize: number;
        jsHeapSizeLimit: number;
      };
    }).memory;

    if (perfMemory) {
      usedJSHeapSizeMB = parseFloat((perfMemory.usedJSHeapSize / 1024 / 1024).toFixed(1));
      totalJSHeapSizeMB = parseFloat((perfMemory.totalJSHeapSize / 1024 / 1024).toFixed(1));
      jsHeapSizeLimitMB = parseFloat((perfMemory.jsHeapSizeLimit / 1024 / 1024).toFixed(1));
    }

    const isMemoryHealthy = usedJSHeapSizeMB && jsHeapSizeLimitMB
      ? (usedJSHeapSizeMB / jsHeapSizeLimitMB) < 0.8
      : true;

    return {
      usedJSHeapSizeMB,
      totalJSHeapSizeMB,
      jsHeapSizeLimitMB,
      activeBlobUrlsCount: 0, // Tracked via privacyManager
      isMemoryHealthy,
    };
  }

  /**
   * Forces memory cleanup by revoking all untracked Blob URLs and resetting state.
   */
  public static triggerGarbageCollection(): void {
    privacyManager.revokeAllObjectUrls();
    console.log('[Shrinker Memory Auditor] Triggered explicit ObjectURL revocation & memory cleanup.');
  }
}
