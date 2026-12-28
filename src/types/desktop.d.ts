export interface DesktopSaveFilePayload {
  defaultFilename: string;
  data: Uint8Array;
  mimeType?: string;
}

export interface DesktopSaveFileResult {
  canceled: boolean;
  filePath?: string;
  filename?: string;
}

export interface IlmekDesktopApi {
  readonly isDesktop: true;
  readonly platform: string;
  saveFile: (payload: DesktopSaveFilePayload) => Promise<DesktopSaveFileResult>;
}

declare global {
  interface Window {
    ilmekDesktop?: IlmekDesktopApi;
  }
}
