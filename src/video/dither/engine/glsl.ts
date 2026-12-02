const COMMENTS = /\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g;
const DIRECTIVE = /^[ \t]*#/m;
const STRUCT = /^\s*(?:(?:lowp|mediump|highp|const|uniform)\s+)*struct\b/;
const PRECISION = /^\s*precision\b/;
const TOKEN =
  /\d+\.\d*(?:[eE][-+]?\d+)?|\.\d+(?:[eE][-+]?\d+)?|\d+(?:[eE][-+]?\d+)?|[A-Za-z_]\w*|\+\+|--|<=|>=|==|!=|&&|\|\||\^\^|[-+*/]=|\S/g;

const topLevelChunks = (source: string): string[] => {
  const code = source.replaceAll(COMMENTS, " ");
  const chunks: string[] = [];
  let depth = 0;
  let start = 0;
  const cut = (end: number) => {
    const chunk = code.slice(start, end).trim();
    start = end;
    if (chunk !== "") {
      chunks.push(chunk);
    }
  };
  for (let index = 0; index < code.length; index += 1) {
    const char = code[index];
    if (char === "{") {
      depth += 1;
    } else if (char === "}") {
      depth -= 1;
      if (depth === 0 && !STRUCT.test(code.slice(start, index))) {
        cut(index + 1);
      }
    } else if (char === ";" && depth === 0) {
      cut(index + 1);
    }
  }
  cut(code.length);
  return chunks;
};

const tokens = (chunk: string) => chunk.match(TOKEN)?.join(" ") ?? "";

const hasDirective = (source: string) =>
  DIRECTIVE.test(source.replaceAll(COMMENTS, " "));

export const withoutSharedHelpers = (
  field: string,
  colorField: string
): string => {
  if (hasDirective(field) || hasDirective(colorField)) {
    return colorField;
  }
  const defined = new Set(topLevelChunks(field).map(tokens));
  return topLevelChunks(colorField)
    .filter((chunk) => PRECISION.test(chunk) || !defined.has(tokens(chunk)))
    .join("\n");
};
