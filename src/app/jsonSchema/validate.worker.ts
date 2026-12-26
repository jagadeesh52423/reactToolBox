import { validateJson } from './utils/validate';

self.onmessage = ({ data }: MessageEvent<{ schema: string; instance: string }>) => {
  self.postMessage(validateJson(data.schema, data.instance));
};
