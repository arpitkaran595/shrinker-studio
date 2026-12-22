// Local Offline FFmpeg WASM Core Loader with Bundled ClassWorker Support
import { FFmpeg } from '@ffmpeg/ffmpeg';
import { toBlobURL } from '@ffmpeg/util';

class FFmpegLoader {
  private ffmpegInstance: FFmpeg | null = null;
  private isLoading: boolean = false;
  private loadPromise: Promise<FFmpeg> | null = null;

  /**
   * Lazy loads and initializes FFmpeg WASM instance using 100% local bundled binaries:
   * - /ffmpeg/ffmpeg-worker.js (Class worker)
   * - /ffmpeg/ffmpeg-core.js (ESM core)
   * - /ffmpeg/ffmpeg-core.wasm (WASM binary)
   * - /ffmpeg/ffmpeg-core.worker.js (Core worker)
   */
  public async getFFmpegInstance(onLog?: (msg: string) => void): Promise<FFmpeg> {
    if (this.ffmpegInstance && this.ffmpegInstance.loaded) {
      return this.ffmpegInstance;
    }

    if (this.isLoading && this.loadPromise) {
      return this.loadPromise;
    }

    this.isLoading = true;
    this.loadPromise = this.initFFmpeg(onLog);

    try {
      const ffmpeg = await this.loadPromise;
      this.ffmpegInstance = ffmpeg;
      return ffmpeg;
    } finally {
      this.isLoading = false;
    }
  }

  private async initFFmpeg(onLog?: (msg: string) => void): Promise<FFmpeg> {
    const ffmpeg = new FFmpeg();

    if (onLog) {
      ffmpeg.on('log', ({ message }) => {
        onLog(message);
      });
    }

    const baseURL = `${window.location.origin}/ffmpeg`;

    try {
      if (onLog) onLog(`Loading 100% local FFmpeg WASM binaries from ${baseURL}...`);

      // Construct Blob URLs for all 4 required local files (eliminates CDN calls and cross-origin worker blocks)
      const classWorkerURL = await toBlobURL(`${baseURL}/ffmpeg-worker.js`, 'text/javascript');
      const coreURL = await toBlobURL(`${baseURL}/ffmpeg-core.js`, 'text/javascript');
      const wasmURL = await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, 'application/wasm');
      const workerURL = await toBlobURL(`${baseURL}/ffmpeg-core.worker.js`, 'text/javascript');

      await ffmpeg.load({
        classWorkerURL,
        coreURL,
        wasmURL,
        workerURL,
      });

      if (onLog) onLog('FFmpeg WASM Engine initialized successfully from local origin (/ffmpeg/).');
      return ffmpeg;
    } catch (err) {
      const errorObj = err instanceof Error ? err : new Error(String(err));
      const fullStack = errorObj.stack || errorObj.message || String(err);
      
      console.error('[FFmpegLoader Exception Diagnostics]', errorObj);
      if (onLog) onLog(`FFmpeg Load Error Details: ${fullStack}`);

      throw new Error(`FFmpeg WASM Local Initialization Failed: ${errorObj.message}\nStack: ${fullStack}`);
    }
  }

  public terminate(): void {
    if (this.ffmpegInstance) {
      try {
        this.ffmpegInstance.terminate();
      } catch {
        // Ignore termination errors
      }
      this.ffmpegInstance = null;
    }
    this.loadPromise = null;
  }
}

export const ffmpegLoader = new FFmpegLoader();
