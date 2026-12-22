// Batch Export Orchestrator
import { QueueItem } from '../types';
import { StreamWriter } from './StreamWriter';
import { privacyManager } from '../security/privacy';

export class BatchExportManager {
  /**
   * Triggers download/save for all completed items in the queue sequentially.
   */
  public static async exportAllCompleted(items: QueueItem[]): Promise<number> {
    const completedItems = items.filter((i) => i.status === 'completed' && i.outputBlob);
    let count = 0;

    for (const item of completedItems) {
      if (item.outputBlob) {
        const ext = item.settings.outputContainer || 'mp4';
        const nameParts = item.file.name.split('.');
        nameParts.pop();
        const baseName = nameParts.join('.');
        const exportName = `${baseName}_compressed.${ext}`;

        StreamWriter.downloadBlob(item.outputBlob, exportName);
        count++;
        // Small delay between browser downloads to prevent popup blocker
        await new Promise((res) => setTimeout(res, 300));
      }
    }

    return count;
  }

  /**
   * Exports detailed audit log report for a specific queue item.
   */
  public static exportItemLogs(item: QueueItem): void {
    const logs: string[] = [];
    logs.push(`=== Shrinker Compression Audit Report ===`);
    logs.push(`Date: ${new Date().toISOString()}`);
    logs.push(`File: ${item.file.name}`);
    logs.push(`Original Size: ${(item.file.size / 1024 / 1024).toFixed(2)} MB`);
    if (item.outputFilesize) {
      logs.push(`Compressed Size: ${(item.outputFilesize / 1024 / 1024).toFixed(2)} MB`);
      logs.push(`Space Saved: ${item.compressionRatio}%`);
    }
    logs.push(`Engine Used: ${item.engineUsed || 'unknown'}`);
    logs.push(`Status: ${item.status}`);
    logs.push(`\n--- Settings ---`);
    logs.push(JSON.stringify(item.settings, null, 2));

    if (item.errorDetails) {
      logs.push(`\n--- Error Details ---`);
      logs.push(`Reason: ${item.errorDetails.reason}`);
      logs.push(`Recovery: ${item.errorDetails.recoveryAction}`);
      logs.push(...item.errorDetails.logs);
    }

    StreamWriter.downloadLogs(logs, item.file.name);
  }

  /**
   * Sanitizes all active Blob URLs in memory.
   */
  public static clearMemory(): void {
    privacyManager.revokeAllObjectUrls();
  }
}
