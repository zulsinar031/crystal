import * as vscode from 'vscode';
import { AssistLevel } from './types';

export const EXT_NAME = 'CRYSTAL';          // the only place the display name lives in code
export const SECRET_KEY = 'crystal.apiKey';

export interface Settings {
  enabled: boolean;
  assistLevel: AssistLevel;
  hintOnly: boolean;
  dailyLimit: number;
  model: string;
  reasoningEffort: string;
  baseUrl: string;
  debounceMs: number;
}

export function getSettings(): Settings {
  const c = vscode.workspace.getConfiguration('crystal');
  return {
    enabled: c.get<boolean>('enabled', true),
    assistLevel: c.get<AssistLevel>('assistLevel', 'line'),
    hintOnly: c.get<boolean>('hintOnly', false),
    dailyLimit: c.get<number>('dailyLimit', 0),
    model: c.get<string>('model', 'openai/gpt-oss-20b'),
    reasoningEffort: c.get<string>('reasoningEffort', 'low'),
    baseUrl: c.get<string>('baseUrl', 'https://api.groq.com/openai/v1'),
    debounceMs: c.get<number>('debounceMs', 400),
  };
}
