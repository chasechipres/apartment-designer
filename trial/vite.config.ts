import { mergeConfig } from 'vite';
import app from '../vite.config.ts';
export default mergeConfig(app, { root: import.meta.dirname, build: { outDir: '../dist/trial', emptyOutDir: true } });
