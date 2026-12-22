// Smart Engine Router with Automated Fallback Matrix
import { IEngine, CompressionOptions, CompressionResult } from '../interfaces/IEngine';
import { WebCodecsEngine } from '../webcodecs/WebCodecsEngine';
import { FFmpegEngine } from '../ffmpeg/FFmpegEngine';

export class EngineRouter implements IEngine {
  public readonly engineType = 'webcodecs' as const; // Primary facade preference
  private webCodecsEngine = new WebCodecsEngine();
  private ffmpegEngine = new FFmpegEngine();
  private activeEngine: IEngine | null = null;

  public async canProcess(): Promise<boolean> {
    return true; // Smart router can process any file via fallback
  }

  public async compress(options: CompressionOptions): Promise<CompressionResult> {
    const { metadata, settings, onLog } = options;

    const log = (msg: string) => {
      if (onLog) onLog(`[EngineRouter] ${msg}`);
    };

    // User engine preference override
    if (settings.preferredEngine === 'ffmpeg-wasm') {
      log('User explicitly requested FFmpeg WASM engine.');
      this.activeEngine = this.ffmpegEngine;
      return this.ffmpegEngine.compress(options);
    }

    // Proactive check: Can WebCodecs process this file & container?
    const canUseWebCodecs = await this.webCodecsEngine.canProcess(metadata, settings);

    if (canUseWebCodecs) {
      log('WebCodecs hardware support confirmed. Attempting GPU Hardware Accelerated Compression...');
      this.activeEngine = this.webCodecsEngine;

      try {
        return await this.webCodecsEngine.compress(options);
      } catch (webcodecsError) {
        const errorMsg = webcodecsError instanceof Error ? webcodecsError.message : String(webcodecsError);
        log(`WebCodecs Hardware Encoding failed (${errorMsg}). Automatically falling back to FFmpeg WASM...`);
      }
    } else {
      log('WebCodecs unavailable for this container/codec. Routing to FFmpeg WASM Engine...');
    }

    // Fallback path to FFmpeg WASM
    this.activeEngine = this.ffmpegEngine;
    return this.ffmpegEngine.compress(options);
  }

  public async cancel(): Promise<void> {
    if (this.activeEngine) {
      await this.activeEngine.cancel();
    }
  }
}

export const engineRouter = new EngineRouter();
