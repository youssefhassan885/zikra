import { AsyncLocalStorage } from 'node:async_hooks';
export const als = new AsyncLocalStorage();
export const APP_BASE = 9_000_000_000_000;
export const isAppUid = id => Number(id) >= APP_BASE;
