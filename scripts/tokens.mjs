// Group identical style values once, including the retained legacy panels.
// Textures, world materials and canvas paints are independent of CSS.
export function palette(css) {
  const colors = new Map();
  const sheet = css
    .replace(/#[a-f\d]{3,8}\b(?![-\w])/gi, (literal) => {
      if (![4, 5, 7, 9].includes(literal.length)) return literal;
      let c = literal.toLowerCase();
      if (c.length < 6) c = "#" + Array.from(c.slice(1), (v) => v + v).join("");
      const n = "--paint-" + c.slice(1);
      colors.set(n, c);
      return "var(" + n + ")";
    })
    .replace(
      /font-size:\s*(\d+)px/g,
      (_, s) =>
        "font-size:var(--" +
        (s >= 22 ? "title" : s >= 18 ? "num" : "body") +
        ")",
    );
  return (
    ":root{" +
    [...colors].map(([n, c]) => n + ":" + c).join(";") +
    "}\n" +
    sheet
  );
}
