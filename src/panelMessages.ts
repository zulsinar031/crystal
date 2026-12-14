import { AssistLevel } from './types';

export type SetKey = 'enabled' | 'assistLevel' | 'hintOnly' | 'dailyLimit';
export interface SetMessage { key: SetKey; value: boolean | string | number }

const LEVELS: AssistLevel[] = ['syntax', 'line', 'block'];

/** The webview is untrusted input: accept only known settings with sane values. */
export function validateSet(key: unknown, value: unknown): SetMessage | null {
  switch (key) {
    case 'enabled':
    case 'hintOnly':
      return typeof value === 'boolean' ? { key, value } : null;
    case 'assistLevel':
      return typeof value === 'string' && (LEVELS as string[]).includes(value) ? { key, value } : null;
    case 'dailyLimit': {
      const n = typeof value === 'number' ? value : NaN;
      return Number.isInteger(n) && n >= 0 && n <= 10000 ? { key, value: n } : null;
    }
    default:
      return null;
  }
}

export interface PanelState {
  enabled: boolean;
  assistLevel: AssistLevel;
  hintOnly: boolean;
  dailyLimit: number;
  count: number;
  hasKey: boolean;
  lastError: string | null;
  model: string;
}
