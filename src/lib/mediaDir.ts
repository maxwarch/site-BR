import path from 'node:path';
import { optionalEnv } from './api';

export function getMediaDir(): string {
  const configured = optionalEnv('VITRINE_MEDIA_DIR');
  return configured ? path.resolve(configured) : path.resolve(process.cwd(), '.local-media');
}
