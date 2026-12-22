// Fictional geography. The districts share the real names, not municipal boundaries.
export const districts = [
  ['São Lourenço', 'Pátio industrial', 0x5b89b5],
  ['Santo Antônio', 'Vila dos estudantes', 0xe78146],
  ['Califórnia', 'Becos e mirantes', 0xf5b83e],
  ['Mangabinha', 'Trilhos e oficinas', 0x46b5a9],
  ['Centro', 'Comércio e rádio', 0xee6455],
  ['Pontalzinho', 'Galerias e jardins', 0xb897de],
  ['Ferradas', 'Roças de cacau', 0x78b950],
  ['São Caetano', 'Orla e pescaria', 0x41aad6],
  ['Conceição', 'Feira da Lua', 0xf1977c],
  ['Góes Calmon', 'Altos da Torre 007', 0x47618f],
] as const;

export function districtIndex(ix:number, iz:number) {
  if (ix === 7 && iz >= 2 && iz <= 4) return 9;
  if (iz === 4 && (ix===3 || ix===4)) return 4;
  return (ix < 3 ? 0 : ix < 5 ? 1 : 2) + (iz < 2 ? 0 : iz < 4 ? 3 : 6);
}

export function districtAt(plan:{axesX:readonly number[],axesZ:readonly number[]},x:number,z:number) {
  function cell(axes:readonly number[],n:number) {
    const end = axes.findIndex(value=>value>n);
    return end < 0 ? axes.length-2 : Math.max(0,end-1);
  }
  return districtIndex(cell(plan.axesX,x),cell(plan.axesZ,z));
}
