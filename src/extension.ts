import * as vscode from 'vscode';
import { EXT_NAME, SECRET_KEY, getSettings } from './config';
import { Budget } from './budget';
import { chat } from './llm';
import { buildCompletionPrompt, buildFixPrompt, parseFix } from './prompt';
import { cleanCompletion } from './postprocess';
import { PanelProvider } from './panel';

let lastError: string | null = null;
let warnedNoKey = false;

function sleep(ms: number, token: vscode.CancellationToken): Promise<void> {
  return new Promise((resolve) => {
    const t = setTimeout(resolve, ms);
    token.onCancellationRequested(() => { clearTimeout(t); resolve(); });
  });
}

function abortFrom(token?: vscode.CancellationToken): AbortController {
  const ctrl = new AbortController();
  token?.onCancellationRequested(() => ctrl.abort());
  return ctrl;
}

export function activate(ctx: vscode.ExtensionContext) {
  const out = vscode.window.createOutputChannel(EXT_NAME);
  const budget = new Budget(ctx.globalState);
  const getKey = () => ctx.secrets.get(SECRET_KEY);

  // ---- control panel (activity bar) ------------------------------------------------------------
  const panel = new PanelProvider(ctx, async () => {
    const s = getSettings();
    return {
      enabled: s.enabled, assistLevel: s.assistLevel, hintOnly: s.hintOnly, dailyLimit: s.dailyLimit,
      count: budget.count(), hasKey: !!(await getKey()), lastError, model: s.model,
    };
  });
  ctx.subscriptions.push(
    vscode.window.registerWebviewViewProvider(PanelProvider.viewType, panel),
    ctx.secrets.onDidChange(() => panel.update()),
  );

  // ---- status bar: on/off, today's count, budget ------------------------------------------
  const status = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
  status.command = 'crystal.openPanel';
  const refresh = () => {
    const s = getSettings();
    const n = budget.count();
    if (!s.enabled) {
      status.text = `$(circle-slash) ${EXT_NAME} off`;
      status.tooltip = 'Suggestions are off. Click to open the controls.';
    } else if (budget.isExhausted(s.dailyLimit)) {
      status.text = `$(lock) ${EXT_NAME} ${n}/${s.dailyLimit}`;
      status.tooltip = 'Daily budget used up. Write it yourself.';
    } else {
      status.text = `$(sparkle) ${EXT_NAME} ${s.dailyLimit > 0 ? `${n}/${s.dailyLimit}` : n}`;
      status.tooltip = lastError
        ? `Last error: ${lastError}`
        : `${n} suggestion${n === 1 ? '' : 's'} accepted today (level: ${s.assistLevel}). Click to open the controls.`;
    }
    if (lastError && s.enabled) status.text = `$(warning) ${status.text.replace(/^\$\([^)]+\) /, '')}`;
    status.show();
    panel.update();
  };
  refresh();

  const fail = (e: unknown) => {
    if ((e as Error)?.name === 'AbortError') return;
    lastError = (e as Error)?.message ?? String(e);
    out.appendLine(`[error] ${lastError}`);
    refresh();
  };

  // ---- commands ------------------------------------------------------------------------------
  ctx.subscriptions.push(
    vscode.commands.registerCommand('crystal.setApiKey', async () => {
      const key = await vscode.window.showInputBox({
        prompt: 'Groq API key (stored in VS Code secret storage)',
        password: true,
        ignoreFocusOut: true,
      });
      if (key) {
        await ctx.secrets.store(SECRET_KEY, key.trim());
        warnedNoKey = false;
        lastError = null;
        refresh();
        vscode.window.showInformationMessage(`${EXT_NAME}: API key saved.`);
      }
    }),
    vscode.commands.registerCommand('crystal.openPanel', () => vscode.commands.executeCommand('workbench.view.extension.crystal')),
    vscode.commands.registerCommand('crystal.toggle', async () => {
      const s = getSettings();
      await vscode.workspace.getConfiguration('crystal').update('enabled', !s.enabled, vscode.ConfigurationTarget.Global);
    }),
    vscode.commands.registerCommand('crystal.resetToday', async () => { await budget.reset(); refresh(); }),
    // runs when an inline suggestion is accepted
    vscode.commands.registerCommand('crystal.accepted', async () => { await budget.recordAccept(); refresh(); }),
    vscode.workspace.onDidChangeConfiguration((e) => { if (e.affectsConfiguration('crystal')) refresh(); }),
    status,
    out,
  );

  // ---- inline completion ---------------------------------------------------------------------
  ctx.subscriptions.push(
    vscode.languages.registerInlineCompletionItemProvider({ language: 'python' }, {
      async provideInlineCompletionItems(doc, position, _ictx, token) {
        const s = getSettings();
        if (!s.enabled || budget.isExhausted(s.dailyLimit)) return;

        // only help while the user is actually typing something, never on a blank line
        const linePrefix = doc.lineAt(position).text.slice(0, position.character);
        if (linePrefix.trim().length === 0 || linePrefix.trimStart().startsWith('#')) return;

        const apiKey = await getKey();
        if (!apiKey) {
          if (!warnedNoKey) {
            warnedNoKey = true;
            vscode.window.showWarningMessage(`${EXT_NAME}: no API key yet.`, 'Set key').then((c) => {
              if (c) vscode.commands.executeCommand('crystal.setApiKey');
            });
          }
          return;
        }

        await sleep(s.debounceMs, token);
        if (token.isCancellationRequested) return;

        const prefix = doc.getText(new vscode.Range(new vscode.Position(0, 0), position));
        const lastLine = doc.lineCount - 1;
        const suffix = doc.getText(new vscode.Range(position, new vscode.Position(lastLine, doc.lineAt(lastLine).text.length)));

        const ctrl = abortFrom(token);
        try {
          const raw = await chat(
            buildCompletionPrompt(prefix, suffix, s.assistLevel),
            {
              baseUrl: s.baseUrl, apiKey, model: s.model, reasoningEffort: s.reasoningEffort,
              maxTokens: 400, temperature: 0.1,
              stop: s.assistLevel === 'block' ? undefined : ['\n'],
            },
            ctrl.signal,
          );
          if (token.isCancellationRequested) return;
          if (lastError) { lastError = null; refresh(); }

          const text = cleanCompletion(raw, s.assistLevel, linePrefix);
          if (!text) return;
          const item = new vscode.InlineCompletionItem(text, new vscode.Range(position, position), {
            command: 'crystal.accepted',
            title: 'Suggestion accepted',
          });
          return [item];
        } catch (e) {
          fail(e);
          return;
        }
      },
    }),
  );

  // ---- error quick fix: explain, and optionally correct the one line --------------------------
  ctx.subscriptions.push(
    vscode.languages.registerCodeActionsProvider({ language: 'python' }, {
      provideCodeActions(doc, range, context) {
        const diag = context.diagnostics.find((d) => d.range.intersection(range) || d.range.contains(range));
        if (!diag) return [];
        const action = new vscode.CodeAction(`${EXT_NAME}: explain this error`, vscode.CodeActionKind.QuickFix);
        action.diagnostics = [diag];
        action.command = {
          command: 'crystal.fixLine',
          title: 'Explain error',
          arguments: [doc.uri, diag.range.start.line, diag.message],
        };
        return [action];
      },
    }, { providedCodeActionKinds: [vscode.CodeActionKind.QuickFix] }),

    vscode.commands.registerCommand('crystal.fixLine', async (uri: vscode.Uri, line: number, message: string) => {
      const s = getSettings();
      const apiKey = await getKey();
      if (!apiKey) { vscode.commands.executeCommand('crystal.setApiKey'); return; }

      const doc = await vscode.workspace.openTextDocument(uri);
      const original = doc.lineAt(line).text;
      const from = Math.max(0, line - 15);
      const to = Math.min(doc.lineCount - 1, line + 15);
      const context = doc.getText(new vscode.Range(from, 0, to, doc.lineAt(to).text.length));

      let reply: string;
      try {
        reply = await vscode.window.withProgress(
          { location: vscode.ProgressLocation.Window, title: `${EXT_NAME}: thinking…` },
          () => chat(buildFixPrompt(context, line + 1, original, message), {
            baseUrl: s.baseUrl, apiKey, model: s.model, reasoningEffort: s.reasoningEffort,
            maxTokens: 600, temperature: 0.1,
          }),
        );
      } catch (e) {
        fail(e);
        vscode.window.showErrorMessage(`${EXT_NAME}: ${(e as Error).message}`);
        return;
      }

      const fix = parseFix(reply, s.hintOnly);
      const sameAsBefore = fix.fixedLine !== null && fix.fixedLine.trim() === original.trim();
      if (!fix.fixedLine || sameAsBefore) {
        vscode.window.showInformationMessage(`${EXT_NAME}: ${fix.explanation}`);
        return;
      }

      const choice = await vscode.window.showInformationMessage(
        `${fix.explanation}  →  ${fix.fixedLine.trim()}`,
        'Apply',
      );
      if (choice !== 'Apply') return;

      if (doc.lineAt(line).text !== original) {
        vscode.window.showWarningMessage(`${EXT_NAME}: that line changed in the meantime, so nothing was applied.`);
        return;
      }
      const edit = new vscode.WorkspaceEdit();
      edit.replace(uri, doc.lineAt(line).range, fix.fixedLine);
      await vscode.workspace.applyEdit(edit);
      await budget.recordAccept();
      refresh();
    }),
  );
}

export function deactivate() {}
