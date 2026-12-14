export interface HtmlParams {
  nonce: string;
  cspSource: string;
  jakartaUri: string;
  anuratiUri: string | null;   // null when the font file isn't there: the title falls back to Plus Jakarta
  anuratiFormat: string;       // 'opentype' | 'truetype' | 'woff2' | 'woff'
}

export function panelHtml(p: HtmlParams): string {
  const anurati = p.anuratiUri
    ? `@font-face { font-family: 'Anurati'; src: url('${p.anuratiUri}') format('${p.anuratiFormat}'); font-display: swap; }`
    : '';
  return /* html */ `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'nonce-${p.nonce}' ${p.cspSource}; font-src ${p.cspSource}; script-src 'nonce-${p.nonce}';">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<style nonce="${p.nonce}">
@font-face { font-family: 'Plus Jakarta Sans'; src: url('${p.jakartaUri}') format('woff2'); font-weight: 200 800; font-display: swap; }
${anurati}
:root { --line: var(--vscode-widget-border, rgba(128,128,128,.35)); --muted: var(--vscode-descriptionForeground); }
* { box-sizing: border-box; }
body { margin: 0; padding: 18px 14px 28px; font-family: 'Plus Jakarta Sans', var(--vscode-font-family), sans-serif;
       font-size: 13px; line-height: 1.5; color: var(--vscode-foreground); }
.brand { font-family: 'Anurati', 'Plus Jakarta Sans', sans-serif; font-weight: 400; font-size: 26px; letter-spacing: .22em;
         margin: 0 0 4px; text-align: center; }
.tag { margin: 0 0 22px; text-align: center; color: var(--muted); font-size: 12px; }
.card { border: 1px solid var(--line); border-radius: 12px; padding: 14px; margin-bottom: 12px; }
.card h2 { margin: 0 0 10px; font-size: 11px; font-weight: 600; letter-spacing: .08em; text-transform: uppercase; color: var(--muted); }
.row { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.row + .row { margin-top: 12px; }
.row .label { font-weight: 600; }
.row .hint { color: var(--muted); font-size: 12px; margin-top: 2px; }
.switch { position: relative; width: 38px; height: 22px; flex: none; }
.switch input { opacity: 0; width: 100%; height: 100%; margin: 0; position: absolute; cursor: pointer; z-index: 1; }
.switch span { position: absolute; inset: 0; border-radius: 22px; background: var(--vscode-input-background); border: 1px solid var(--line); transition: background .15s; }
.switch span::after { content: ''; position: absolute; top: 2px; left: 2px; width: 16px; height: 16px; border-radius: 50%; background: var(--vscode-foreground); opacity: .7; transition: transform .15s, opacity .15s; }
.switch input:checked + span { background: var(--vscode-button-background); border-color: transparent; }
.switch input:checked + span::after { transform: translateX(16px); background: var(--vscode-button-foreground); opacity: 1; }
.switch input:focus-visible + span { outline: 1px solid var(--vscode-focusBorder); }
.seg { display: grid; grid-template-columns: repeat(3, 1fr); border: 1px solid var(--line); border-radius: 10px; padding: 3px; gap: 3px; }
.seg button { font: inherit; font-weight: 600; padding: 6px 0; border: 0; border-radius: 7px; cursor: pointer; background: transparent; color: var(--vscode-foreground); }
.seg button:hover { background: var(--vscode-toolbar-hoverBackground); }
.seg button[aria-pressed="true"] { background: var(--vscode-button-background); color: var(--vscode-button-foreground); }
.desc { margin: 10px 2px 0; color: var(--muted); font-size: 12px; min-height: 36px; }
.big { font-size: 28px; font-weight: 700; line-height: 1; }
.big small { font-size: 14px; font-weight: 500; color: var(--muted); }
.bar { height: 6px; border-radius: 6px; background: var(--vscode-input-background); border: 1px solid var(--line); overflow: hidden; margin-top: 10px; }
.bar > div { height: 100%; width: 0; background: var(--vscode-button-background); transition: width .25s; }
.bar.warn > div { background: var(--vscode-editorWarning-foreground); }
.bar.full > div { background: var(--vscode-errorForeground); }
input[type=number] { width: 72px; font: inherit; padding: 4px 6px; text-align: right; color: var(--vscode-input-foreground);
                     background: var(--vscode-input-background); border: 1px solid var(--line); border-radius: 6px; }
input[type=number]:focus { outline: 1px solid var(--vscode-focusBorder); }
.link { font: inherit; background: none; border: 0; padding: 0; color: var(--vscode-textLink-foreground); cursor: pointer; }
.link:hover { text-decoration: underline; }
.btn { font: inherit; font-weight: 600; padding: 5px 12px; border-radius: 8px; border: 0; cursor: pointer;
       background: var(--vscode-button-secondaryBackground); color: var(--vscode-button-secondaryForeground); }
.btn:hover { background: var(--vscode-button-secondaryHoverBackground); }
.ok { color: var(--vscode-testing-iconPassed, #3fb950); }
.err { color: var(--vscode-errorForeground); font-size: 12px; margin-top: 8px; word-break: break-word; }
.foot { text-align: center; color: var(--muted); font-size: 11px; margin-top: 16px; }
.off { opacity: .45; pointer-events: none; }
</style>
</head>
<body>
<h1 class="brand">CRYSTAL</h1>
<p class="tag">You write the code. I help with the small stuff.</p>

<div class="card">
  <div class="row">
    <div><div class="label">Suggestions</div><div class="hint" id="stateText"></div></div>
    <label class="switch"><input type="checkbox" id="enabled" aria-label="Suggestions on or off"><span></span></label>
  </div>
</div>

<div id="controls">
  <div class="card">
    <h2>How much can I write?</h2>
    <div class="seg" id="levels">
      <button data-level="syntax" aria-pressed="false">Syntax</button>
      <button data-level="line" aria-pressed="false">Line</button>
      <button data-level="block" aria-pressed="false">Block</button>
    </div>
    <p class="desc" id="levelDesc"></p>
  </div>

  <div class="card">
    <div class="row">
      <div><div class="label">Hints only for errors</div><div class="hint">Explain what's wrong, never show the fixed code.</div></div>
      <label class="switch"><input type="checkbox" id="hintOnly" aria-label="Hints only for errors"><span></span></label>
    </div>
  </div>

  <div class="card">
    <h2>Today</h2>
    <div class="big"><span id="count">0</span><small id="ofLimit"></small></div>
    <div class="bar" id="bar"><div id="fill"></div></div>
    <div class="row">
      <div class="hint">Daily limit <span>(0 = none)</span></div>
      <input type="number" id="limit" min="0" max="10000" step="1" aria-label="Daily limit">
    </div>
    <div class="row"><button class="link" id="reset">Reset today's count</button></div>
  </div>
</div>

<div class="card">
  <h2>Connection</h2>
  <div class="row">
    <div id="keyText"></div>
    <button class="btn" id="setKey">Set key</button>
  </div>
  <div class="err" id="error" hidden></div>
</div>

<div class="foot" id="model"></div>

<script nonce="${p.nonce}">
(function () {
  var vscode = acquireVsCodeApi();
  var $ = function (id) { return document.getElementById(id); };
  var DESC = {
    syntax: 'Only finishes the syntax you are in the middle of: a bracket, a keyword, the rest of a call. A few characters at most.',
    line: 'Finishes the rest of the line you are typing. Never more than one line.',
    block: 'Finishes the current statement, up to 5 lines. Never whole functions.'
  };

  function send(key, value) { vscode.postMessage({ type: 'set', key: key, value: value }); }

  $('enabled').addEventListener('change', function (e) { send('enabled', e.target.checked); });
  $('hintOnly').addEventListener('change', function (e) { send('hintOnly', e.target.checked); });
  $('levels').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-level]');
    if (b) send('assistLevel', b.getAttribute('data-level'));
  });
  $('limit').addEventListener('change', function (e) {
    var n = parseInt(e.target.value, 10);
    send('dailyLimit', isNaN(n) || n < 0 ? 0 : n);
  });
  $('reset').addEventListener('click', function () { vscode.postMessage({ type: 'reset' }); });
  $('setKey').addEventListener('click', function () { vscode.postMessage({ type: 'setKey' }); });

  function render(s) {
    $('enabled').checked = s.enabled;
    $('stateText').textContent = s.enabled ? 'On' : 'Off';
    $('controls').className = s.enabled ? '' : 'off';

    var buttons = document.querySelectorAll('#levels button');
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].setAttribute('aria-pressed', String(buttons[i].getAttribute('data-level') === s.assistLevel));
    }
    $('levelDesc').textContent = DESC[s.assistLevel] || '';
    $('hintOnly').checked = s.hintOnly;

    $('count').textContent = String(s.count);
    $('ofLimit').textContent = s.dailyLimit > 0 ? ' / ' + s.dailyLimit : ' accepted';
    if (document.activeElement !== $('limit')) $('limit').value = String(s.dailyLimit);
    var bar = $('bar');
    if (s.dailyLimit > 0) {
      var pct = Math.min(100, (s.count / s.dailyLimit) * 100);
      bar.hidden = false;
      $('fill').style.width = pct + '%';
      bar.className = 'bar' + (pct >= 100 ? ' full' : pct >= 80 ? ' warn' : '');
    } else {
      bar.hidden = true;
    }

    $('keyText').innerHTML = s.hasKey ? '<span class="ok">&#10003;</span> API key set' : 'No API key yet';
    $('setKey').textContent = s.hasKey ? 'Change' : 'Set key';
    var err = $('error');
    err.hidden = !s.lastError;
    err.textContent = s.lastError || '';
    $('model').textContent = s.model;
  }

  window.addEventListener('message', function (e) {
    if (e.data && e.data.type === 'state') render(e.data.state);
  });
  vscode.postMessage({ type: 'ready' });
})();
</script>
</body>
</html>`;
}
