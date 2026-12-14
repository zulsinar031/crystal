import * as fs from 'fs';
import * as vscode from 'vscode';
import { panelHtml } from './panelHtml';
import { PanelState, validateSet } from './panelMessages';

const FONT_FORMATS: Record<string, string> = { otf: 'opentype', ttf: 'truetype', woff2: 'woff2', woff: 'woff' };

/** Finds the Anurati font file whatever its capitalisation (anurati-regular.otf, Anurati-Regular.otf...). */
function findAnurati(fontsDir: vscode.Uri): { file: string; format: string } | null {
  try {
    const file = fs.readdirSync(fontsDir.fsPath).find((f) => /^anurati.*\.(otf|ttf|woff2?)$/i.test(f));
    if (!file) return null;
    return { file, format: FONT_FORMATS[file.split('.').pop()!.toLowerCase()] };
  } catch {
    return null;
  }
}

function nonce(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  return Array.from({ length: 32 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
}

export class PanelProvider implements vscode.WebviewViewProvider {
  static readonly viewType = 'crystal.panel';
  private view?: vscode.WebviewView;

  constructor(private ctx: vscode.ExtensionContext, private getState: () => Promise<PanelState>) {}

  resolveWebviewView(view: vscode.WebviewView) {
    this.view = view;
    const media = vscode.Uri.joinPath(this.ctx.extensionUri, 'media');
    view.webview.options = { enableScripts: true, localResourceRoots: [media] };

    const fonts = vscode.Uri.joinPath(media, 'fonts');
    const anurati = findAnurati(fonts);
    view.webview.html = panelHtml({
      nonce: nonce(),
      cspSource: view.webview.cspSource,
      jakartaUri: view.webview.asWebviewUri(vscode.Uri.joinPath(fonts, 'PlusJakartaSans-latin.woff2')).toString(),
      anuratiUri: anurati ? view.webview.asWebviewUri(vscode.Uri.joinPath(fonts, anurati.file)).toString() : null,
      anuratiFormat: anurati?.format ?? 'opentype',
    });

    view.webview.onDidReceiveMessage(async (m) => {
      switch (m?.type) {
        case 'ready':
          await this.update();
          break;
        case 'set': {
          const ok = validateSet(m.key, m.value);
          if (ok) {
            await vscode.workspace.getConfiguration('crystal').update(ok.key, ok.value, vscode.ConfigurationTarget.Global);
          }
          break;
        }
        case 'setKey':
          vscode.commands.executeCommand('crystal.setApiKey');
          break;
        case 'reset':
          vscode.commands.executeCommand('crystal.resetToday');
          break;
      }
    });
    view.onDidChangeVisibility(() => { if (view.visible) this.update(); });
  }

  async update() {
    if (!this.view) return;
    this.view.webview.postMessage({ type: 'state', state: await this.getState() });
  }
}
