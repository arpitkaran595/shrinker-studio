// Priority Task Queue State Machine & Scheduler
import { QueueItem, CompressionSettings } from '../types';
import { engineRouter } from '../engine/router/EngineRouter';
import { inspectVideoFile } from '../inspector/videoInspector';
import { privacyManager } from '../security/privacy';

type QueueListener = (items: QueueItem[]) => void;

class TaskQueueManager {
  private items: QueueItem[] = [];
  private listeners: Set<QueueListener> = new Set();
  private activeJobsCount = 0;
  private maxConcurrentJobs = 2; // Default 2 parallel encodes to prevent CPU/GPU starvation
  private isProcessingQueue = false;

  /**
   * Adds new files to the queue, automatically inspecting their metadata and setting initial presets.
   */
  public async addFiles(files: File[], defaultSettings: CompressionSettings): Promise<void> {
    for (const file of files) {
      const id = `task_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;

      const newItem: QueueItem = {
        id,
        file,
        metadata: null,
        settings: { ...defaultSettings },
        status: 'analyzing',
        progress: {
          percentage: 0,
          currentFrame: 0,
          totalFrames: 0,
          currentFps: 0,
          encodingSpeed: 0,
          bytesProcessed: 0,
          estimatedOutputSize: 0,
          etaSeconds: 0,
          currentPhase: 'demuxing',
        },
        addedAt: Date.now(),
      };

      this.items.push(newItem);
      this.notifyListeners();

      // Inspect file metadata asynchronously
      try {
        const inspection = await inspectVideoFile(file);
        const item = this.items.find((i) => i.id === id);
        if (item) {
          item.metadata = inspection.metadata;
          item.status = 'queued';
          this.notifyListeners();
          this.processQueue();
        }
      } catch {
        const item = this.items.find((i) => i.id === id);
        if (item) {
          item.status = 'error';
          item.errorDetails = {
            reason: 'Failed to inspect video metadata.',
            recoveryAction: 'Verify file is not corrupted and retry.',
            logs: ['Metadata inspection failed.'],
          };
          this.notifyListeners();
        }
      }
    }

    this.processQueue();
  }

  /**
   * Subscribes a listener to queue state changes.
   */
  public subscribe(listener: QueueListener): () => void {
    this.listeners.add(listener);
    listener([...this.items]);
    return () => this.listeners.delete(listener);
  }

  private notifyListeners(): void {
    const clone = [...this.items];
    for (const listener of this.listeners) {
      listener(clone);
    }
  }

  public getItems(): QueueItem[] {
    return [...this.items];
  }

  /**
   * Updates compression settings for a specific queue item.
   */
  public updateSettings(id: string, settings: Partial<CompressionSettings>): void {
    const item = this.items.find((i) => i.id === id);
    if (item && item.status !== 'processing') {
      item.settings = { ...item.settings, ...settings };
      this.notifyListeners();
    }
  }

  /**
   * Reorders queue priority (move up/down).
   */
  public moveItem(id: string, direction: 'up' | 'down'): void {
    const index = this.items.findIndex((i) => i.id === id);
    if (index < 0) return;

    const newIndex = direction === 'up' ? index - 1 : index + 1;
    if (newIndex < 0 || newIndex >= this.items.length) return;

    const temp = this.items[index];
    this.items[index] = this.items[newIndex];
    this.items[newIndex] = temp;

    this.notifyListeners();
  }

  /**
   * Removes an item from the queue.
   */
  public removeItem(id: string): void {
    const item = this.items.find((i) => i.id === id);
    if (item && item.outputUrl) {
      privacyManager.revokeObjectUrl(item.outputUrl);
    }

    this.items = this.items.filter((i) => i.id !== id);
    this.notifyListeners();
  }

  /**
   * Clears all completed or cancelled items.
   */
  public clearCompleted(): void {
    for (const item of this.items) {
      if ((item.status === 'completed' || item.status === 'cancelled') && item.outputUrl) {
        privacyManager.revokeObjectUrl(item.outputUrl);
      }
    }

    this.items = this.items.filter((i) => i.status !== 'completed' && i.status !== 'cancelled');
    this.notifyListeners();
  }

  /**
   * Pauses an active job or queued item.
   */
  public pauseTask(id: string): void {
    const item = this.items.find((i) => i.id === id);
    if (item && (item.status === 'processing' || item.status === 'queued')) {
      item.status = 'paused';
      this.notifyListeners();
    }
  }

  /**
   * Resumes a paused task.
   */
  public resumeTask(id: string): void {
    const item = this.items.find((i) => i.id === id);
    if (item && item.status === 'paused') {
      item.status = 'queued';
      this.notifyListeners();
      this.processQueue();
    }
  }

  /**
   * Cancels a processing task.
   */
  public async cancelTask(id: string): Promise<void> {
    const item = this.items.find((i) => i.id === id);
    if (item && item.status === 'processing') {
      item.status = 'cancelled';
      await engineRouter.cancel();
      this.notifyListeners();
    } else if (item) {
      item.status = 'cancelled';
      this.notifyListeners();
    }
  }

  /**
   * Retries a failed or cancelled task.
   */
  public retryTask(id: string): void {
    const item = this.items.find((i) => i.id === id);
    if (item) {
      item.status = 'queued';
      item.progress.percentage = 0;
      item.errorDetails = undefined;
      this.notifyListeners();
      this.processQueue();
    }
  }

  /**
   * Main Queue Processing Loop
   */
  private async processQueue(): Promise<void> {
    if (this.isProcessingQueue) return;
    this.isProcessingQueue = true;

    try {
      while (this.activeJobsCount < this.maxConcurrentJobs) {
        const nextItem = this.items.find((i) => i.status === 'queued');
        if (!nextItem || !nextItem.metadata) break;

        this.executeTask(nextItem);
      }
    } finally {
      this.isProcessingQueue = false;
    }
  }

  private async executeTask(item: QueueItem): Promise<void> {
    if (!item.metadata) return;

    this.activeJobsCount++;
    item.status = 'processing';
    item.startedAt = Date.now();
    this.notifyListeners();

    try {
      const result = await engineRouter.compress({
        file: item.file,
        metadata: item.metadata,
        settings: item.settings,
        onProgress: (progress) => {
          item.progress = { ...progress };
          this.notifyListeners();
        },
      });

      item.status = 'completed';
      item.completedAt = Date.now();
      item.outputBlob = result.outputBlob;
      item.outputFilesize = result.outputFilesize;
      item.outputUrl = privacyManager.createTrackedObjectUrl(result.outputBlob);
      item.engineUsed = result.engineUsed;

      // Calculate compression ratio (% saved)
      const originalSize = item.file.size;
      const savedBytes = Math.max(0, originalSize - result.outputFilesize);
      item.compressionRatio = Math.round((savedBytes / originalSize) * 100);

      item.progress.percentage = 100;
      item.progress.currentPhase = 'finalizing';
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      item.status = 'error';
      item.errorDetails = {
        reason: msg,
        recoveryAction: 'Try switching engine to FFmpeg WASM or reducing target resolution.',
        logs: [msg],
      };
    } finally {
      this.activeJobsCount--;
      this.notifyListeners();
      // Continue queue
      this.processQueue();
    }
  }
}

export const queueManager = new TaskQueueManager();
