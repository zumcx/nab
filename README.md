<img src="icons/nab-256.png" alt="Nab icon" width="96" height="96">

# Nab - Screenshot shortcuts

Nab is a small GNOME Shell extension that brings the macOS screenshot shortcuts to
GNOME's built-in screenshot tool.

<img src="screenshots/nab-screenshot.png" alt="Nab in Extension Manager, with its settings showing the three shortcuts" width="720">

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

### From extensions.gnome.org

Search for "Nab" in the Extension Manager app or on
[extensions.gnome.org](https://extensions.gnome.org) and switch it on.

### From source

Clone the repository, compile the settings schema, and link the checkout into
your extensions folder:

```sh
git clone https://github.com/zumcx/nab.git
cd nab
glib-compile-schemas schemas/
mkdir -p ~/.local/share/gnome-shell/extensions
ln -s "$PWD" ~/.local/share/gnome-shell/extensions/nab@zumcx.github.io
```

GNOME Shell only discovers new extensions when it starts. On Wayland that means
logging out and back in. Then enable the extension:

```sh
gnome-extensions enable nab@zumcx.github.io
```

## Changing the shortcuts

Open the extension's settings, from the Extensions or Extension Manager app or
with:

```sh
gnome-extensions prefs nab@zumcx.github.io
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
gnome-extensions info nab@zumcx.github.io
journalctl --user -b -g Nab
```

## Uninstall

```sh
gnome-extensions disable nab@zumcx.github.io
rm ~/.local/share/gnome-shell/extensions/nab@zumcx.github.io
```

## Compatibility

The extension relies on private members of the shell's screenshot UI
and its area selector. These can
change between major GNOME releases, so after an upgrade, check them against
the new `screenshot.js` and add the new version to `shell-version` in
`metadata.json`.

## Releasing

Build the zip to upload to extensions.gnome.org:

```sh
gnome-extensions pack --force --extra-source=LICENSE .
```

## License

GPL-2.0-or-later. See [LICENSE](LICENSE).
