# CRYSTAL

A VS Code extension for Python that helps in small, deliberate ways and leaves the coding to you.

<!--
  📸 SCREENSHOT 1 (hero GIF) — save as docs/demo.gif  (aim for 8-12 seconds, under ~5 MB)
  Record two things in one take, in the Extension Development Host window:
    1. type `for i in `, pause, the grey suggestion appears, press Tab
    2. make an error (e.g. `if x == 1` with no colon), press Ctrl+. , choose "CRYSTAL: explain this error",
       the notification shows the explanation and the corrected line, click Apply
  A free Windows tool for this is ScreenToGif.
-->
![CRYSTAL suggesting a line and explaining an error](docs/demo.gif)

Most AI coding tools drift toward writing everything for you. CRYSTAL is built around limits:

- **It only helps while you are typing.** No suggestions on a blank line, none in comments.
- **It can only write a little.** Three levels cap what it may insert, enforced in code and not just asked of the model:
  - `syntax`: finish the bracket, keyword or call you are in the middle of (one short line)
  - `line`: finish the current line (default)
  - `block`: finish the current statement, at most 5 lines. Never whole functions.
- **Errors get explained, not rewritten.** On an error squiggle, the quick fix (`Ctrl + .`) explains the mistake in one sentence. For mechanical slips (a missing colon, bracket or quote) it also offers the corrected line. When the fix depends on what *you* meant (a missing condition, name or value), it won't guess: it tells you what to supply. Turn on *Hints only* to never see fixed code at all.
- **A daily budget.** The status bar counts the suggestions you accepted today. Set a daily limit and suggestions switch off when you reach it.

## Error help

<!--
  📸 SCREENSHOT 2 (quick fix) — save as docs/quickfix.png
  The notification in the bottom-right corner after choosing "CRYSTAL: explain this error" on a missing-colon
  error, with the Apply button visible and the red squiggle on the line behind it.
-->
![An error explained in one sentence with the corrected line](docs/quickfix.png)

## The control panel

<!--
  📸 SCREENSHOT 3 (panel) — save as docs/panel.png
  The CRYSTAL panel open in the sidebar, with the real Anurati title showing (the font file must be in
  media/fonts first). Have a few suggestions accepted so the "Today" card isn't zero. Crop to the panel
  plus a little of the editor.
-->
![The CRYSTAL control panel](docs/panel.png)

Click the **✦ CRYSTAL** item in the status bar, or the crystal icon in the activity bar, to open the controls: on/off, how much it may write, hints-only for errors, today's count with a daily limit, and the API key.

The title is set in [Anurati](https://www.dafont.com/anurati.font) and the rest of the panel in Plus Jakarta Sans. Plus Jakarta Sans is bundled (SIL Open Font License, see `media/fonts/PlusJakartaSans-OFL.txt`). **Anurati is not bundled**: download it and drop the font file into `media/fonts/`. Any capitalisation of the filename works (`Anurati-Regular.otf`, `anurati-regular.otf`). Without it the title falls back to Plus Jakarta Sans.

## Run it

You need Node 18+ and a [Groq API key](https://console.groq.com).

```bash
npm install
npm run compile
```

Open this folder in VS Code and press **F5**. A second window opens with the extension loaded. In that window:

1. Run **CRYSTAL: Set Groq API Key** from the Command Palette (or use the panel). Paste just the key, starting with `gsk_`. It is stored in VS Code's secret storage, not in settings.
2. Open a `.py` file and start typing, for example `for i in `, then pause.

To install it in your everyday VS Code: `npm run package`, then **Extensions: Install from VSIX…**.

## Settings

All of these except the model, endpoint and delay are also in the panel.

| Setting | Default | What it does |
|---|---|---|
| `crystal.assistLevel` | `line` | `syntax`, `line` or `block` |
| `crystal.dailyLimit` | `0` | Stop after this many accepted suggestions per day (0 = no limit) |
| `crystal.hintOnly` | `false` | Error help explains but never shows code |
| `crystal.enabled` | `true` | Suggestions on or off |
| `crystal.model` | `openai/gpt-oss-20b` | Any chat model your endpoint offers |
| `crystal.reasoningEffort` | `low` | Sent as `reasoning_effort`. Use `none` for Qwen models; clear it for models that don't support it |
| `crystal.baseUrl` | Groq | Any OpenAI-compatible endpoint, e.g. a local Ollama at `http://localhost:11434/v1` |
| `crystal.debounceMs` | `400` | Pause after typing before asking |

The endpoint and model are deliberately not editable from the panel, so the webview can't be used to redirect your code to another server.

## Privacy

Code around your cursor (up to 60 lines before it and 20 after) is sent to the endpoint you configure. With the default settings that is Groq. Point `baseUrl` at a local model if that matters.

## Tests

```bash
npm test
```

30 tests cover output cleaning (fence stripping, echo removal, per-level caps), the prompts and error-fix parsing, the daily budget (including day rollover), the HTTP layer against a fake local server, validation of messages from the panel, and the panel's HTML (CSP, fonts, valid script). The VS Code integration itself (`src/extension.ts`, `src/panel.ts`) is not covered by automated tests.

## Known limits

- Python only for now.
- Each suggestion is a separate API call, so it needs a network connection and a fast model. Reasoning models are slower than non-reasoning ones even at `low` effort.
- The quick fix relies on a Python language server (such as Pylance) to report the error. No diagnostics, no quick fix.
- Timeouts and cancelled requests fail silently, by design, so a slow network doesn't spam you.
- Custom fonts only work inside the panel. The status bar and notifications use VS Code's own font.
