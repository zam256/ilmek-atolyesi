import { encode, type DitherMethod, type UnencodedFrame } from 'modern-gif';

export interface GifEncodeRequest {
  width: number;
  height: number;
  delay: number;
  frames: ArrayBuffer[];
  maxColors?: number;
  dither?: DitherMethod;
}

export type GifWorkerResponse =
  | { type: 'progress'; progress: number }
  | { type: 'done'; buffer: ArrayBuffer }
  | { type: 'error'; message: string };

interface WorkerGlobalScopeLike {
  onmessage: ((event: MessageEvent<GifEncodeRequest>) => void) | null;
  postMessage: (message: GifWorkerResponse, transfer?: Transferable[]) => void;
}

const workerScope = self as unknown as WorkerGlobalScopeLike;

function toErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }
  return 'GIF kodlama sırasında beklenmeyen bir hata oluştu.';
}

workerScope.onmessage = async (event: MessageEvent<GifEncodeRequest>) => {
  try {
    const payload = event.data;
    const width = Math.max(1, Math.floor(payload.width));
    const height = Math.max(1, Math.floor(payload.height));
    const delay = Math.max(20, Math.round(payload.delay));
    const rawFrames = payload.frames;

    if (!Array.isArray(rawFrames) || rawFrames.length === 0) {
      workerScope.postMessage({
        type: 'error',
        message: 'Kodlanacak kare bulunamadı.',
      });
      return;
    }

    workerScope.postMessage({ type: 'progress', progress: 0.08 });

    const unencodedFrames: UnencodedFrame[] = [];
    const total = rawFrames.length;
    const progressStep = Math.max(1, Math.floor(total / 12));

    for (let i = 0; i < total; i++) {
      const frameBuffer = rawFrames[i];
      unencodedFrames.push({
        data: new Uint8ClampedArray(frameBuffer),
        delay,
      });

      if (i % progressStep === 0 || i === total - 1) {
        const prepProgress = 0.08 + ((i + 1) / total) * 0.24;
        workerScope.postMessage({
          type: 'progress',
          progress: Math.min(0.32, prepProgress),
        });
      }
    }

    workerScope.postMessage({ type: 'progress', progress: 0.36 });

    const maxColors =
      typeof payload.maxColors === 'number'
        ? Math.max(2, Math.min(255, Math.round(payload.maxColors)))
        : 255;

    const encodedBuffer = await encode({
      width,
      height,
      frames: unencodedFrames,
      maxColors,
      dither: payload.dither,
      looped: true,
      loopCount: 0,
      format: 'arrayBuffer',
    });

    const transferable =
      encodedBuffer instanceof ArrayBuffer
        ? encodedBuffer
        : new Uint8Array(encodedBuffer).slice().buffer;

    workerScope.postMessage({ type: 'progress', progress: 1 });
    workerScope.postMessage({ type: 'done', buffer: transferable }, [transferable]);
  } catch (error) {
    workerScope.postMessage({
      type: 'error',
      message: toErrorMessage(error),
    });
  }
};
