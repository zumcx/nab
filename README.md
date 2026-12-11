# Command-4

A small GNOME Shell extension that brings the macOS screenshot shortcuts to
GNOME's built-in screenshot tool.

| Shortcut | What it does |
|---|---|
| **Ctrl+Shift+3** | Captures the whole screen immediately (all monitors, in one image), like `Shift+Print`. |
| **Ctrl+Shift+4** | Starts a selection: drag an area and it is captured when you release. |
| **Ctrl+Shift+5** | Opens the screenshot tool, like `Print`. |

After Ctrl+Shift+4:

- The screen dims with a crosshair and no leftover rectangle. Drag to select;
  releasing the mouse captures the area. A click without a drag does nothing.
- **Space** switches to window mode; click a window to capture it. Press Space
  again to go back to area selection.
- **Esc** cancels.

Every capture is copied to the clipboard and saved to `Pictures/Screenshots`,
as GNOME always does.

These behaviours only apply when the tool was opened with Ctrl+Shift+4. Opened
any other way, the tool behaves exactly as stock GNOME does, and the selection
rectangle it remembers between uses is left alone.

## Requirements

GNOME Shell 51.

## Install

Clone the repository, compile the settings schema, and link the checkout into
your extensions folder:

```sh
git clone <repository-url> command-4
cd command-4
glib-compile-schemas schemas/
mkdir -p ~/.local/share/gnome-shell/extensions
ln -s "$PWD" ~/.local/share/gnome-shell/extensions/command-4@local
```

GNOME Shell only discovers new extensions when it starts. On Wayland that means
logging out and back in. Then enable the extension:

```sh
gnome-extensions enable command-4@local
```

## Changing the shortcuts

Open the extension's settings, from the Extensions or Extension Manager app or
with:

```sh
gnome-extensions prefs command-4@local
```

Select a shortcut and press the new combination. Backspace disables a
shortcut, and the undo button puts the default back. Changes apply
immediately. A combination that GNOME is already using (including this
extension's own current shortcuts) is acted on by the shell rather than
recorded, so free it first.

The shell takes the shortcuts over everywhere, so applications no longer
receive them. With the defaults, that affects Ctrl+Shift+3, 4 and 5 in
spreadsheet apps (number, currency and percent formatting).

## Troubleshooting

```sh
gnome-extensions info command-4@local
journalctl --user -b -g Command-4
```

## Uninstall

```sh
gnome-extensions disable command-4@local
rm ~/.local/share/gnome-shell/extensions/command-4@local
```

## Compatibility

The extension relies on private members of the shell's screenshot UI
and its area selector. These can
change between major GNOME releases, so after an upgrade, check them against
the new `screenshot.js` and add the new version to `shell-version` in
`metadata.json`.
