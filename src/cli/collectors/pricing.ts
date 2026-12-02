interface Price {
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite: number;
}

const p = (input: number, output: number, cacheRead = input * 0.1, cacheWrite = input * 1.25): Price => ({
  input,
  output,
  cacheRead,
  cacheWrite,
});

const TABLE: [RegExp, Price][] = [
  [/fable-5-2|mythos-5-2/, p(8, 40, 0.2)],
  [/fable|mythos/, p(10, 50)],
  [/opus-5-5/, p(4, 20, 0.2)],
  [/opus-(5|4-[5-8])/, p(5, 25)],
  [/opus/, p(15, 75)],
  [/sonnet-5-5/, p(2, 10, 0.1)],
  [/sonnet-5/, p(2, 10)],
  [/sonnet/, p(3, 15)],
  [/haiku-5/, p(0.1, 0.5)],
  [/haiku-4/, p(1, 5)],
  [/haiku/, p(0.8, 4)],
  [/gpt-5.*mini|o4-mini|gpt-4\.1-mini/, p(0.25, 2, 0.025, 0)],
  [/gpt-5|codex/, p(1.25, 10, 0.125, 0)],
  [/gpt-4\.1|o3/, p(2, 8, 0.5, 0)],
  [/gpt-4o/, p(2.5, 10, 1.25, 0)],
  [/gemini.*flash/, p(0.3, 2.5, 0.03, 0)],
  [/gemini/, p(1.25, 10, 0.125, 0)],
  [/grok/, p(3, 15, 0.75, 0)],
  [/deepseek/, p(0.28, 0.42, 0.028, 0)],
  [/kimi|glm|qwen/, p(0.6, 2.5, 0.15, 0)],
];

const FALLBACK = p(3, 15);

export const priceFor = (model: string): Price =>
  TABLE.find(([pattern]) => pattern.test(model.toLowerCase()))?.[1] ?? FALLBACK;

export const costOf = (
  model: string,
  t: { input: number; output: number; cacheRead: number; cacheWrite: number }
) => {
  const price = priceFor(model);
  return (
    (t.input * price.input +
      t.output * price.output +
      t.cacheRead * price.cacheRead +
      t.cacheWrite * price.cacheWrite) /
    1_000_000
  );
};
