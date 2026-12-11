# Command-4

A small GNOME Shell extension that brings the macOS window-screenshot habit to
GNOME's built-in screenshot tool.

- **Ctrl+Shift+3** captures the whole screen immediately (all monitors, in one
  image), like `Shift+Print`.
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

The shortcuts are stored in the extension's own settings schema, under the
keys `screenshot-screen` and `open-selection`. Run this from the checkout:

```sh
gsettings --schemadir schemas set org.gnome.shell.extensions.command-4 \
    open-selection "['<Control><Shift>4']"
```

Note that the shell grabs the shortcuts globally, so applications no longer
receive them. With the defaults, that affects Ctrl+Shift+3 and Ctrl+Shift+4 in
spreadsheet apps (number and currency formatting).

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
