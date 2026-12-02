const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export const formatInt = (n: number) => Math.round(n).toLocaleString("en-US");

export const compact = (n: number): { value: string; unit: string } => {
  const units: [number, string][] = [
    [1e12, "trillion"],
    [1e9, "billion"],
    [1e6, "million"],
    [1e3, "thousand"],
  ];
  for (const [size, unit] of units) {
    if (n >= size) {
      const v = n / size;
      return { value: v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(2), unit };
    }
  }
  return { value: formatInt(n), unit: "" };
};

export const shortCompact = (n: number) => {
  const { value, unit } = compact(n);
  const suffix: Record<string, string> = { trillion: "T", billion: "B", million: "M", thousand: "K", "": "" };
  return `${value}${suffix[unit]}`;
};

export const formatDay = (key: string) => {
  const [, m, d] = key.slice(0, 10).split("-").map(Number);
  return `${MONTHS[m - 1]} ${d}`;
};

export const monthName = (index: number) => MONTHS[index];

export const formatHour = (hour: number) => `${String(hour).padStart(2, "0")}:00`;

export const formatDuration = (minutes: number) => {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
};

export const prettyModel = (id: string) => {
  const claude = id.match(/^claude-([a-z]+)-(\d+)(?:-(\d+))?/);
  if (claude) {
    const [, family, major, minor] = claude;
    return `Claude ${family[0].toUpperCase()}${family.slice(1)} ${major}${minor ? `.${minor}` : ""}`;
  }
  const gpt = id.match(/^gpt-([\d.]+)(.*)$/);
  if (gpt) {
    const rest = gpt[2].split("-").filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1));
    return [`GPT-${gpt[1]}`, ...rest].join(" ");
  }
  return id
    .split("-")
    .map((w) => (/^\d/.test(w) ? w : w[0]?.toUpperCase() + w.slice(1)))
    .join(" ");
};

export const repoName = (full: string) => full.split("/").pop() ?? full;
