export const actions = [
  ['fwd', 'FRENTE', 'KeyW'],
  ['back', 'TRÁS', 'KeyS'],
  ['left', 'ESQUERDA', 'KeyA'],
  ['right', 'DIREITA', 'KeyD'],
  ['walk', 'ANDAR', 'AltLeft'],
  ['jump', 'PULAR', 'Space'],
  ['dash', 'DASH', 'ShiftLeft'],
  ['dodge', 'ESQUIVA', 'KeyC'],
  ['atk', 'ATAQUE', 'KeyJ'],
  ['heavy', 'ATQ. FORTE', 'KeyK'],
  ['lock', 'FIXAR ALVO', 'KeyQ'],
  ['swap', 'TROCAR ALVO', 'KeyE'],
  ['slide', 'DESLIZAR / GRIND', 'ControlLeft'],
  ['parry', 'APARAR', 'KeyR'],
  ['interact', 'CONVERSAR', 'KeyF'],
  ['trick', 'MANOBRA AÉREA', 'KeyT'],
  ['item', 'USAR ITEM DA ARENA', 'KeyG'],
  ['cycle-item', 'TROCAR ITEM DA ARENA', 'KeyV'],
] as const;

export type Action = (typeof actions)[number][0];
const STORAGE_KEY = 'arena_keys';
const reserved =
  /^(F\d{1,2}|Meta.*|OS.*|ContextMenu|PrintScreen|ScrollLock|Pause|NumLock|Unidentified|Escape)$/;
const fallbackKeys = Array.from('XZVBGYUHNMOPTIKLJREWASDFQC', (key) => `Key${key}`);

function defaults() {
  return Object.fromEntries(actions.map(([action, , code]) => [action, code])) as Record<Action, string>;
}

function normalize(code: string) {
  return code.replace(/^(Shift|Control|Alt)Right$/, '$1Left');
}

export function createControls() {
  let bindings = defaults();
  const held = new Set<string>();
  let padX = 0;
  let padY = 0;
  try {
    const stored: Record<string, unknown> | null = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    if (stored) {
      const unique = new Set<string>();
      const entry = defaults();
      for (const [action] of actions) {
        const value = stored[action];
        if (value === undefined) continue;
        if (typeof value !== 'string' || !value || reserved.test(value) || unique.has(value))
          throw new Error();
        unique.add(value);
        entry[action] = value;
      }
      for (const [action, , code] of actions) {
        if (stored[action] !== undefined) continue;
        const free = !unique.has(code) ? code : fallbackKeys.find((key) => !unique.has(key));
        if (!free) throw new Error();
        entry[action] = free;
        unique.add(free);
      }
      bindings = entry;
    }
  } catch {
    /* A sessão usa os atalhos padrão se o armazenamento não estiver disponível. */
  }

  function persist() {
    held.clear();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(bindings));
    } catch {
      /* Preferência da sessão. */
    }
  }

  function setBinding(action: Action, key: string) {
    const code = normalize(key);
    if (reserved.test(code)) return { accepted: false } as const;
    const swap = actions.find(([other]) => other !== action && bindings[other] === code);
    if (swap) bindings[swap[0]] = bindings[action];
    bindings[action] = code;
    persist();
    return { accepted: true, swappedLabel: swap?.[1] } as const;
  }

  function boundAction(code: string) {
    return actions.find(([action]) => bindings[action] === code)?.[0];
  }

  return {
    code: (action: Action) => bindings[action],
    held: (action: Action) => held.has(bindings[action]),
    movement() {
      const x = Number(held.has(bindings.right)) - Number(held.has(bindings.left));
      const y = Number(held.has(bindings.fwd)) - Number(held.has(bindings.back));
      return x || y ? ([x, y] as const) : ([padX, padY] as const);
    },
    gamepad(x: number, y: number) {
      padX = x;
      padY = y;
    },
    press(key: string) {
      const code = normalize(key);
      const action = boundAction(code);
      if (action) held.add(code);
      return action;
    },
    release(key: string) {
      const code = normalize(key);
      return held.delete(code) ? boundAction(code) : undefined;
    },
    clear() {
      held.clear();
      padX = 0;
      padY = 0;
    },
    setBinding,
    reset() {
      bindings = defaults();
      persist();
    },
  };
}
