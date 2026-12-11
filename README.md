# Command-4

A small GNOME Shell extension that brings the macOS window-screenshot habit to
GNOME's built-in screenshot tool.

- **Ctrl+Shift+4** opens the screenshot tool in area-selection mode, whatever
  mode it was last left in.
- **Space** then switches to window mode; click a window to capture it. Press
  Space again to go back to area selection.
- **Enter** captures, as usual.

The Space override only applies when the tool was opened with Ctrl+Shift+4.
Opened any other way (for example with `Print`), the tool behaves exactly as
stock GNOME does.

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

## Changing the shortcut

The shortcut is stored in the extension's own settings schema. Run this from
the checkout:

```sh
gsettings --schemadir schemas set org.gnome.shell.extensions.command-4 \
    open-selection "['<Control><Shift>4']"
```

Note that the shell grabs the shortcut globally, so applications no longer
receive it. With the default, that affects Ctrl+Shift+4 in spreadsheet apps
(currency formatting).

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
(`_selectionButton`, `_windowButton`, `_screencastInProgress`). These can
change between major GNOME releases, so after an upgrade, check them against
the new `screenshot.js` and add the new version to `shell-version` in
`metadata.json`.
