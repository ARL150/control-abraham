/**
 * Teclas aceptadas por el canal samsung.remote.control (Tizen 2016+).
 * Se usa como lista blanca para no reenviar texto arbitrario a la TV.
 */
export const ALLOWED_KEYS = new Set<string>([
  'KEY_POWER', 'KEY_POWEROFF',
  'KEY_VOLUP', 'KEY_VOLDOWN', 'KEY_MUTE',
  'KEY_CHUP', 'KEY_CHDOWN', 'KEY_CH_LIST', 'KEY_PRECH',
  'KEY_HOME', 'KEY_RETURN', 'KEY_EXIT', 'KEY_SOURCE', 'KEY_MENU', 'KEY_INFO', 'KEY_GUIDE', 'KEY_TOOLS',
  'KEY_UP', 'KEY_DOWN', 'KEY_LEFT', 'KEY_RIGHT', 'KEY_ENTER',
  'KEY_PLAY', 'KEY_PAUSE', 'KEY_STOP', 'KEY_FF', 'KEY_REWIND', 'KEY_REC',
  'KEY_0', 'KEY_1', 'KEY_2', 'KEY_3', 'KEY_4', 'KEY_5', 'KEY_6', 'KEY_7', 'KEY_8', 'KEY_9',
  'KEY_RED', 'KEY_GREEN', 'KEY_YELLOW', 'KEY_CYAN',
  'KEY_HDMI', 'KEY_HDMI1', 'KEY_HDMI2', 'KEY_HDMI3', 'KEY_HDMI4', 'KEY_TV',
  'KEY_CAPTION', 'KEY_AD',
]);

export type KeyCmd = 'Click' | 'Press' | 'Release';
