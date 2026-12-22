// Direct-to-Disk Stream Writer & Download Manager
import { privacyManager } from '../security/privacy';

export class StreamWriter {
  /**
   * Checks if browser supports native File System Access API for direct disk streaming.
   */
  public static isFileSystemAccessSupported(): boolean {
    return 'showSaveFilePicker' in window;
  }

  /**
   * Triggers file download for a generated output Blob.
   */
  public static downloadBlob(blob: Blob, filename: string): void {
    const sanitizedFilename = privacyManager.sanitizeFilename(filename);
    const url = URL.createObjectURL(blob);
    
    const a = document.createElement('a');
    a.href = url;
    a.download = sanitizedFilename;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();

    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 1000);
  }

  /**
   * Prompts user to pick a save location using File System Access API and writes the Blob stream directly to disk.
   */
  public static async saveToDisk(blob: Blob, defaultFilename: string): Promise<boolean> {
    const sanitizedFilename = privacyManager.sanitizeFilename(defaultFilename);

    if (this.isFileSystemAccessSupported()) {
      try {
        const ext = defaultFilename.split('.').pop() || 'mp4';
        const handle = await (window as unknown as {
          showSaveFilePicker: (options: object) => Promise<FileSystemFileHandle>;
        }).showSaveFilePicker({
          suggestedName: sanitizedFilename,
          types: [
            {
              description: 'Video File',
              accept: { [`video/${ext}`]: [`.${ext}`] },
            },
          ],
        });

        const writable = await handle.createWritable();
        const stream = blob.stream();
        await stream.pipeTo(writable);
        return true;
      } catch (err) {
        if ((err as Error).name === 'AbortError') {
          return false; // User cancelled file picker
        }
        // Fallback to standard Blob download on write error
        this.downloadBlob(blob, sanitizedFilename);
        return true;
      }
    } else {
      this.downloadBlob(blob, sanitizedFilename);
      return true;
    }
  }

  /**
   * Triggers download of log file text for debugging/diagnostics.
   */
  public static downloadLogs(logs: string[], filename: string): void {
    const textContent = logs.join('\n');
    const blob = new Blob([textContent], { type: 'text/plain;charset=utf-8' });
    this.downloadBlob(blob, `${privacyManager.sanitizeFilename(filename)}_compression_log.txt`);
  }
}
