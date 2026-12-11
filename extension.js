import Clutter from 'gi://Clutter';
import Meta from 'gi://Meta';
import Shell from 'gi://Shell';

import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {captureScreenshot} from 'resource:///org/gnome/shell/ui/screenshot.js';

const OPEN_SELECTION = 'open-selection';
const SCREENSHOT_SCREEN = 'screenshot-screen';

// macOS-style screenshot shortcuts for GNOME's built-in screenshot tool.
//
// One shortcut captures the whole screen immediately, the same way the
// shell's own Shift+Print does.
//
// The other opens the tool forced into area-selection mode. While the tool
// was opened that way, Space switches between window mode and area selection
// instead of capturing. Opening the tool any other way (Print) is untouched.
//
// This reaches into private members of Main.screenshotUI (_selectionButton,
// _windowButton, _screencastInProgress); re-check them on major GNOME releases.
export default class Command4Extension extends Extension {
    enable() {
        this._armed = false;
        this._settings = this.getSettings();

        const ui = Main.screenshotUI;

        const modes = Shell.ActionMode.ALL & ~(
            Shell.ActionMode.LOGIN_SCREEN |
            Shell.ActionMode.LOCK_SCREEN |
            Shell.ActionMode.UNLOCK_SCREEN);

        Main.wm.addKeybinding(
            OPEN_SELECTION,
            this._settings,
            Meta.KeyBindingFlags.IGNORE_AUTOREPEAT,
            modes,
            () => this._open());

        Main.wm.addKeybinding(
            SCREENSHOT_SCREEN,
            this._settings,
            Meta.KeyBindingFlags.IGNORE_AUTOREPEAT,
            modes,
            () => this._screenshotScreen());

        // Capture phase, so Space is intercepted no matter which child of the
        // screenshot UI holds key focus.
        this._capturedId = ui.connect('captured-event',
            (_actor, event) => this._onCapturedEvent(event));
        this._closedId = ui.connect('closed', () => {
            this._armed = false;
        });
    }

    disable() {
        Main.wm.removeKeybinding(OPEN_SELECTION);
        Main.wm.removeKeybinding(SCREENSHOT_SCREEN);

        const ui = Main.screenshotUI;
        if (this._capturedId)
            ui.disconnect(this._capturedId);
        if (this._closedId)
            ui.disconnect(this._closedId);

        this._capturedId = 0;
        this._closedId = 0;
        this._armed = false;
        this._settings = null;
    }

    _open() {
        const ui = Main.screenshotUI;

        // open() silently does nothing during a screen recording, and then no
        // 'closed' signal would ever disarm us.
        if (ui._screencastInProgress)
            return;

        this._armed = true;
        ui._selectionButton.checked = true;
        ui.open().catch(err => {
            this._armed = false;
            logError(err, 'Command-4: error opening the screenshot UI');
        });
    }

    async _screenshotScreen() {
        try {
            const shooter = new Shell.Screenshot();
            const [content] = await shooter.screenshot_stage_to_content();

            await captureScreenshot(content.get_texture(), null, 1, null);
        } catch (e) {
            logError(e, 'Command-4: error capturing screenshot');
        }
    }

    _onCapturedEvent(event) {
        if (!this._armed)
            return Clutter.EVENT_PROPAGATE;

        const type = event.type();
        if (type !== Clutter.EventType.KEY_PRESS &&
            type !== Clutter.EventType.KEY_RELEASE)
            return Clutter.EVENT_PROPAGATE;

        if (event.get_key_symbol() !== Clutter.KEY_space)
            return Clutter.EVENT_PROPAGATE;

        if (type === Clutter.EventType.KEY_PRESS) {
            const ui = Main.screenshotUI;
            if (ui._windowButton.checked)
                ui._selectionButton.checked = true;
            else if (ui._windowButton.reactive)
                ui._windowButton.checked = true;
        }

        return Clutter.EVENT_STOP;
    }
}
