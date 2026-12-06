// The inventory strip: what Maren carries, what is selected, and the two objects the
// strip starts with. Items are plain data — id, name, a one-line description — and the
// renderer draws each one's icon from the id, so adding an item is one line here.

export const ITEM_KEY = 'key';
export const ITEM_OIL = 'oil';
export const ITEM_CLOTH = 'cloth';
export const ITEM_MATCHES = 'matches';

export const ITEMS = {
  key: { id: ITEM_KEY, name: 'Brass Key', blurb: 'Father\u2019s key, warm from my belt. It fits the old sea chest.' },
  oil: { id: ITEM_OIL, name: 'Oil Can', blurb: 'Lamp oil, half full. For gears that grind dry.' },
  cloth: { id: ITEM_CLOTH, name: 'Lens Cloth', blurb: 'Soft, folded, smelling faintly of beeswax. For a salt-blind lens.' },
  matches: { id: ITEM_MATCHES, name: 'Matches', blurb: 'Finn\u2019s dry matches, in an oilskin pouch. Mind the wind.' },
};

/** The strip Maren starts with: key and oil can, the two objects the game opens on. */
export function startingInventory() {
  return [ITEMS.key, ITEMS.oil];
}

export function createInventory() {
  const items = startingInventory();
  let selectedId = null;

  function has(id) {
    return items.some((item) => item.id === id);
  }

  /** Add an item once; returns true when it was new. */
  function add(id) {
    if (has(id)) return false;
    items.push(ITEMS[id]);
    return true;
  }

  function remove(id) {
    const at = items.findIndex((item) => item.id === id);
    if (at === -1) return false;
    items.splice(at, 1);
    if (selectedId === id) selectedId = null;
    return true;
  }

  /** Select an item (or null to put it away); selecting what is already selected puts it away. */
  function select(id) {
    if (id === null || !has(id)) {
      selectedId = null;
      return null;
    }
    selectedId = selectedId === id ? null : id;
    return selectedId;
  }

  function selected() {
    return selectedId === null ? null : ITEMS[selectedId];
  }

  function list() {
    return items.slice();
  }

  function reset() {
    items.length = 0;
    items.push(ITEMS.key, ITEMS.oil);
    selectedId = null;
  }

  return { has, add, remove, select, selected, list, reset };
}
