// reads duck.bin: the lines the duck is engraved with, and the areas under them. made by engrave/
export const AREAS = ['all', 'flank', 'breast', 'wing', 'white', 'shiny', 'rump', 'head', 'bill'];
const U = 200; // steps per millimetre

export function unpack(buffer) {
  const v = new DataView(buffer); let at = 0;
  const u8 = () => v.getUint8(at++), i8 = () => v.getInt8(at++), u16 = () => { at += 2; return v.getUint16(at - 2, true); };
  const path = () => { const n = u16(), p = [[u16(), u16()]]; while (p.length < n) { const [x, y] = p[p.length - 1]; p.push([x + i8(), y + i8()]); } return p.map(([x, y]) => [x / U, y / U]); };
  const side = () => {
    const lines = Array.from({ length: u16() }, () => {
      const points = path(), dark = points.map(() => u8() / 255), room = points.map(() => u8() / 255), part = []; // room: how far apart the lines are
      for (let n = u8(); n > 0; n--) { const m = u8() / 2; for (let k = u16(); k > 0; k--) part.push(m); }
      return { points, dark, room, part };
    });
    const areas = Object.fromEntries(AREAS.map((k) => [k, Array.from({ length: u8() }, path)]));
    return { lines, areas, eye: { x: u16() / U, y: u16() / U, r: u16() / U } };
  };
  return { front: side(), back: side() };
}
