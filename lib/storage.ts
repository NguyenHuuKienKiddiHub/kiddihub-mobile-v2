/**
 * App-wide persistence primitive. Re-exports the platform storage abstraction
 * from shared/platform so call sites never import AsyncStorage directly.
 *
 * Native-only project, but the abstraction is kept so storage is mockable in
 * tests and swappable (e.g. to MMKV) in one place.
 */
export { platformStorage } from '@/shared/platform/storage';
export type { PlatformStorage } from '@/shared/platform/storage';
