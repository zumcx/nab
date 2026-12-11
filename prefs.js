// SPDX-License-Identifier: GPL-2.0-or-later

import Adw from 'gi://Adw';
import Gdk from 'gi://Gdk';
import Gtk from 'gi://Gtk';

import {ExtensionPreferences} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

const SHORTCUTS = [
    {
        key: 'screenshot-screen',
        title: 'Capture the whole screen',
        subtitle: 'Takes the screenshot immediately',
    },
    {
        key: 'open-selection',
        title: 'Capture an area or window',
        subtitle: 'Drag to capture an area, or press Space and click a window',
    },
    {
        key: 'open-ui',
        title: 'Open the screenshot tool',
        subtitle: 'Same as pressing Print',
    },
];

const MODIFIER_KEYVALS = new Set([
    Gdk.KEY_Shift_L, Gdk.KEY_Shift_R,
    Gdk.KEY_Control_L, Gdk.KEY_Control_R,
    Gdk.KEY_Alt_L, Gdk.KEY_Alt_R,
    Gdk.KEY_Meta_L, Gdk.KEY_Meta_R,
    Gdk.KEY_Super_L, Gdk.KEY_Super_R,
    Gdk.KEY_Hyper_L, Gdk.KEY_Hyper_R,
    Gdk.KEY_ISO_Level3_Shift, Gdk.KEY_ISO_Level5_Shift,
    Gdk.KEY_Caps_Lock, Gdk.KEY_Num_Lock,
]);

/**
 * The key's unshifted symbol, so that Ctrl+Shift+4 is stored as
 * <Control><Shift>4 rather than <Control><Shift>dollar.
 *
 * @param {Gdk.Display} display
 * @param {number} keyval - the symbol the key press produced
 * @param {number} keycode - the hardware keycode
 * @param {number} group - the active keyboard layout group
 * @returns {number}
 */
export function baseKeyval(display, keyval, keycode, group) {
    const [ok, keys, keyvals] = display.map_keycode(keycode);
    if (ok) {
        const index = keys.findIndex(k => k.group === group && k.level === 0);
        if (index !== -1 && keyvals[index])
            return Gdk.keyval_to_lower(keyvals[index]);
    }

    return Gdk.keyval_to_lower(keyval);
}

/**
 * @param {string[]} accels - the stored value of a shortcut setting
 * @returns {string} a label such as "Ctrl+Shift+4", or "Disabled"
 */
export function shortcutLabel(accels) {
    if (!accels.length)
        return 'Disabled';

    const [ok, keyval, mods] = Gtk.accelerator_parse(accels[0]);
    return ok ? Gtk.accelerator_get_label(keyval, mods) : accels[0];
}

export default class NabPreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const settings = this.getSettings();

        const group = new Adw.PreferencesGroup({
            title: 'Shortcuts',
            description:
                'Select a shortcut to change it. Shortcuts are taken over ' +
                'everywhere, so applications no longer receive them.',
        });
        for (const shortcut of SHORTCUTS)
            group.add(this._createRow(window, settings, shortcut));

        const page = new Adw.PreferencesPage();
        page.add(group);
        window.add(page);
    }

    _createRow(window, settings, {key, title, subtitle}) {
        const row = new Adw.ActionRow({title, subtitle, activatable: true});

        const label = new Gtk.Label({valign: Gtk.Align.CENTER});
        row.add_suffix(label);

        const resetButton = new Gtk.Button({
            icon_name: 'edit-undo-symbolic',
            tooltip_text: 'Reset to default',
            valign: Gtk.Align.CENTER,
            css_classes: ['flat'],
        });
        resetButton.connect('clicked', () => settings.reset(key));
        row.add_suffix(resetButton);

        const update = () => {
            const accels = settings.get_strv(key);
            label.label = shortcutLabel(accels);
            if (accels.length)
                label.remove_css_class('dim-label');
            else
                label.add_css_class('dim-label');
            resetButton.sensitive = settings.get_user_value(key) !== null;
        };
        const changedId = settings.connect(`changed::${key}`, update);
        row.connect('destroy', () => settings.disconnect(changedId));
        update();

        row.connect('activated',
            () => this._captureShortcut(window, settings, key, title));

        return row;
    }

    _captureShortcut(window, settings, key, title) {
        const status = new Adw.StatusPage({
            icon_name: 'preferences-desktop-keyboard-shortcuts-symbolic',
            title: 'Press the new shortcut',
            description: 'Esc cancels. Backspace disables the shortcut.',
        });

        const toolbar = new Adw.ToolbarView({content: status});
        toolbar.add_top_bar(new Adw.HeaderBar());

        const dialog = new Adw.Dialog({
            title,
            child: toolbar,
            content_width: 420,
            content_height: 320,
        });

        const controller = new Gtk.EventControllerKey({
            propagation_phase: Gtk.PropagationPhase.CAPTURE,
        });
        controller.connect('key-pressed', (_c, keyval, keycode, state) => {
            if (MODIFIER_KEYVALS.has(keyval))
                return Gdk.EVENT_STOP;

            const mods = state & Gtk.accelerator_get_default_mod_mask();

            if (!mods && keyval === Gdk.KEY_Escape) {
                dialog.close();
                return Gdk.EVENT_STOP;
            }

            if (!mods && keyval === Gdk.KEY_BackSpace) {
                settings.set_strv(key, []);
                dialog.close();
                return Gdk.EVENT_STOP;
            }

            const base = baseKeyval(
                dialog.get_display(), keyval, keycode, controller.get_group());

            // A bare key or Shift+key would swallow ordinary typing.
            const hasModifier = mods & ~Gdk.ModifierType.SHIFT_MASK;
            if (!hasModifier || !Gtk.accelerator_valid(base, mods)) {
                status.description =
                    'Shortcuts need Ctrl, Alt or Super. Try another one, ' +
                    'or press Esc to cancel.';
                return Gdk.EVENT_STOP;
            }

            const accel = Gtk.accelerator_name(base, mods);
            const other = SHORTCUTS.find(s =>
                s.key !== key && settings.get_strv(s.key).includes(accel));
            if (other) {
                status.description =
                    `${Gtk.accelerator_get_label(base, mods)} is already ` +
                    `used for “${other.title}”. Try another one, or press ` +
                    'Esc to cancel.';
                return Gdk.EVENT_STOP;
            }

            settings.set_strv(key, [accel]);
            dialog.close();
            return Gdk.EVENT_STOP;
        });
        dialog.add_controller(controller);

        dialog.present(window);
    }
}
