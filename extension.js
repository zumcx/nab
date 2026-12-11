// SPDX-License-Identifier: GPL-2.0-or-later

import Clutter from 'gi://Clutter';
import Meta from 'gi://Meta';
import Shell from 'gi://Shell';

import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {captureScreenshot} from 'resource:///org/gnome/shell/ui/screenshot.js';

const SCREENSHOT_SCREEN = 'screenshot-screen';
const OPEN_SELECTION = 'open-selection';
const OPEN_UI = 'open-ui';

// A press and release closer together than this is a click, not a drag.
const DRAG_THRESHOLD = 4;

// Where the selection rectangle is parked so that none of it is on screen.
const OFFSCREEN = -1000;

// macOS-style screenshot shortcuts for GNOME's built-in screenshot tool.
//
// - screenshot-screen captures the whole screen immediately, the same way the
//   shell's own Shift+Print does.
// - open-ui opens the tool exactly as Print does.
// - open-selection opens the tool in a "Mac session", which lasts until the
//   tool closes:
//     * it starts in area-selection mode with no rectangle on screen;
//     * releasing a drag captures the dragged area;
//     * Space switches between window mode and area selection;
//     * clicking a window in window mode captures it.
//
// Opening the tool any other way leaves it stock, and the rectangle it
// remembers between uses is put back when a Mac session ends.
//
// This reaches into private members of Main.screenshotUI and its area
// selector; re-check them against screenshot.js on major GNOME releases.
export default class NabExtension extends Extension {
    enable() {
        this._armed = false;
        this._dragging = false;
        this._dragStart = null;
        this._savedArea = null;
        this._settings = this.getSettings();

        const ui = Main.screenshotUI;
        const modes = Shell.ActionMode.ALL & ~(
            Shell.ActionMode.LOGIN_SCREEN |
            Shell.ActionMode.LOCK_SCREEN |
            Shell.ActionMode.UNLOCK_SCREEN);

        const bind = (name, handler) => Main.wm.addKeybinding(
            name, this._settings, Meta.KeyBindingFlags.IGNORE_AUTOREPEAT,
            modes, handler);

        bind(SCREENSHOT_SCREEN, () => this._screenshotScreen());
        bind(OPEN_SELECTION, () => this._openMacSession());
        bind(OPEN_UI, () => this._openStock());

        // Capture phase, so events are intercepted no matter which child of
        // the screenshot UI they are headed for.
        this._uiSignals = [
            ui.connect('captured-event',
                (_actor, event) => this._onCapturedEvent(event)),
            ui.connect('closed', () => this._disarm()),
        ];

        const area = ui._areaSelector;
        this._areaSignals = [
            area.connect('drag-started', () => this._onDragStarted()),
            area.connect('drag-ended', () => this._onDragEnded()),
        ];
    }

    disable() {
        Main.wm.removeKeybinding(SCREENSHOT_SCREEN);
        Main.wm.removeKeybinding(OPEN_SELECTION);
        Main.wm.removeKeybinding(OPEN_UI);

        // Closing a Mac session destroys the window thumbnails we connected
        // to and emits 'closed', which disarms us.
        if (this._armed)
            Main.screenshotUI.close(true);
        this._disarm();

        const ui = Main.screenshotUI;
        for (const id of this._uiSignals ?? [])
            ui.disconnect(id);
        for (const id of this._areaSignals ?? [])
            ui._areaSelector.disconnect(id);

        this._uiSignals = null;
        this._areaSignals = null;
        this._settings = null;
    }

    async _screenshotScreen() {
        try {
            const shooter = new Shell.Screenshot();
            const [content] = await shooter.screenshot_stage_to_content();

            await captureScreenshot(content.get_texture(), null, 1, null);
        } catch (e) {
            logError(e, 'Nab: error capturing screenshot');
        }
    }

    _openStock() {
        Main.screenshotUI.open().catch(err =>
            logError(err, 'Nab: error opening the screenshot UI'));
    }

    _openMacSession() {
        const ui = Main.screenshotUI;

        // open() does nothing in either of these states, so there would be no
        // session for us to take over.
        if (ui._screencastInProgress || ui._openingCoroutineInProgress)
            return;

        this._arm();
        ui._selectionButton.checked = true;

        // The window thumbnails are created synchronously inside open(), so
        // they can be hooked as soon as it returns its promise.
        const opened = ui.open();
        this._hookWindows();

        opened.then(() => {
            // If opening failed without emitting 'closed', don't stay armed.
            if (!ui.visible)
                this._disarm();
        }).catch(err => {
            this._disarm();
            logError(err, 'Nab: error opening the screenshot UI');
        });
    }

    _arm() {
        if (this._armed)
            return;

        const area = Main.screenshotUI._areaSelector;

        this._armed = true;
        this._windowsHooked = false;
        this._savedArea =
            [area._startX, area._startY, area._lastX, area._lastY];

        this._clearArea();
        for (const handle of this._handles())
            handle.hide();
    }

    _disarm() {
        if (!this._armed)
            return;

        const area = Main.screenshotUI._areaSelector;

        this._armed = false;
        this._dragging = false;
        this._dragStart = null;

        [area._startX, area._startY, area._lastX, area._lastY] =
            this._savedArea;
        this._savedArea = null;
        area._updateSelectionRect();

        for (const handle of this._handles())
            handle.show();
    }

    _handles() {
        const area = Main.screenshotUI._areaSelector;
        return [
            area._topLeftHandle,
            area._topRightHandle,
            area._bottomLeftHandle,
            area._bottomRightHandle,
        ];
    }

    // Park the selection off screen: nothing is drawn, and a press anywhere
    // starts a brand new selection instead of moving or resizing an old one.
    _clearArea() {
        const area = Main.screenshotUI._areaSelector;

        area._startX = area._lastX = OFFSCREEN;
        area._startY = area._lastY = OFFSCREEN;
        area._updateSelectionRect();
    }

    _hookWindows() {
        if (this._windowsHooked)
            return;
        this._windowsHooked = true;

        // The thumbnails are destroyed when the UI closes, which drops these
        // connections with them.
        const ui = Main.screenshotUI;
        for (const selector of ui._windowSelectors) {
            for (const win of selector.windows()) {
                win.connect('clicked', () => {
                    if (!this._armed || !ui._windowButton.checked)
                        return;

                    win.checked = true;
                    this._capture();
                });
            }
        }
    }

    _capture() {
        const ui = Main.screenshotUI;

        // Leave screen recording to the stock controls.
        if (!ui._shotButton.checked)
            return;

        ui._onCaptureButtonClicked().catch(err =>
            logError(err, 'Nab: error capturing screenshot'));
    }

    _onDragStarted() {
        if (!this._armed)
            return;

        this._dragging = true;
        this._dragStart = global.get_pointer();
    }

    _onDragEnded() {
        // The selector also emits this when it is merely reset, so only react
        // to drags we saw start.
        if (!this._armed || !this._dragging)
            return;
        this._dragging = false;

        const [startX, startY] = this._dragStart;
        const [x, y] = global.get_pointer();
        const dragged =
            Math.abs(x - startX) >= DRAG_THRESHOLD ||
            Math.abs(y - startY) >= DRAG_THRESHOLD;

        // Wait for the selector to finish handling the release before
        // closing the UI underneath it.
        Promise.resolve().then(() => {
            if (!this._armed)
                return;

            const ui = Main.screenshotUI;
            if (dragged && ui._selectionButton.checked && ui._shotButton.checked)
                this._capture();
            else
                this._clearArea();
        });
    }

    // With no selection drawn there is nothing for the stock capture controls
    // to capture in area-selection mode.
    _captureBlocked() {
        const ui = Main.screenshotUI;
        return ui._selectionButton.checked && ui._shotButton.checked;
    }

    _onCapturedEvent(event) {
        if (!this._armed)
            return Clutter.EVENT_PROPAGATE;

        const ui = Main.screenshotUI;
        const type = event.type();

        if (type === Clutter.EventType.BUTTON_PRESS ||
            type === Clutter.EventType.BUTTON_RELEASE ||
            type === Clutter.EventType.TOUCH_BEGIN ||
            type === Clutter.EventType.TOUCH_END) {
            const target = global.stage.get_event_actor(event);
            if (this._captureBlocked() && target &&
                ui._captureButton.contains(target))
                return Clutter.EVENT_STOP;

            return Clutter.EVENT_PROPAGATE;
        }

        if (type !== Clutter.EventType.KEY_PRESS &&
            type !== Clutter.EventType.KEY_RELEASE)
            return Clutter.EVENT_PROPAGATE;

        const symbol = event.get_key_symbol();

        if (symbol === Clutter.KEY_space) {
            if (type === Clutter.EventType.KEY_PRESS && !this._dragging) {
                if (ui._windowButton.checked)
                    ui._selectionButton.checked = true;
                else if (ui._windowButton.reactive)
                    ui._windowButton.checked = true;
            }

            return Clutter.EVENT_STOP;
        }

        const isActivate =
            symbol === Clutter.KEY_Return ||
            symbol === Clutter.KEY_KP_Enter ||
            (symbol === Clutter.KEY_c &&
                event.get_state() & Clutter.ModifierType.CONTROL_MASK);
        if (isActivate && this._captureBlocked())
            return Clutter.EVENT_STOP;

        return Clutter.EVENT_PROPAGATE;
    }
}
