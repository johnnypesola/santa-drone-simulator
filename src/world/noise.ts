export const hashCell = (x: number, z: number, salt = 0) => {
  let bits = Math.imul(x, 374761393) ^ Math.imul(z, 668265263) ^ Math.imul(salt + 11, 1274126177);
  bits = Math.imul(bits ^ (bits >>> 13), 1274126177);
  return ((bits ^ (bits >>> 16)) >>> 0) / 4294967296;
};

export const valueNoise = (x: number, z: number, salt: number) => {
  const column = Math.floor(x);
  const row = Math.floor(z);
  const fx = x - column;
  const fz = z - row;
  const u = fx * fx * (3 - 2 * fx);
  const v = fz * fz * (3 - 2 * fz);
  return (
    (hashCell(column, row, salt) * (1 - u) + hashCell(column + 1, row, salt) * u) * (1 - v) +
    (hashCell(column, row + 1, salt) * (1 - u) + hashCell(column + 1, row + 1, salt) * u) * v
  );
};
