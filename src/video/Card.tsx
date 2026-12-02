import type { ReactNode } from "react";
import { AbsoluteFill } from "remotion";

import type { WrappedProps } from "../shared/types";
import { Identicon, Text, ThemeProvider, useRamp, useTheme } from "./components/ui";
import { DitherAvatar } from "./dither/DitherAvatar";
import { FrameDither } from "./dither/FrameDither";
import { BLOBS } from "./dither/fields";
import { fonts } from "./fonts";
import { formatDuration, formatHour, formatInt, prettyModel, repoName, shortCompact } from "./format";
import { Heatmap, personaFor } from "./scenes/github";
import { mixHex, tokensFor } from "./theme";

export const CARD_FRAMES = 60;

const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

const Stat = ({ label, value, sub }: { label: string; value: ReactNode; sub?: string }) => {
  const { t } = useTheme();
  return (
    <div style={{ padding: "26px 0", borderTop: `2px solid ${t.border}`, minWidth: 0 }}>
      <Text variant="meta" color={t.textSecondary} style={{ fontSize: 26 }}>
        {label}
      </Text>
      <Text
        variant="title"
        style={{ fontSize: 48, marginTop: 6, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}
      >
        {value}
      </Text>
      {sub && (
        <Text variant="meta" color={t.textSecondary} style={{ fontSize: 24, marginTop: 4 }}>
          {sub}
        </Text>
      )}
    </div>
  );
};

const List = ({ title, items }: { title: string; items: string[] }) => {
  const { t } = useTheme();
  return (
    <div style={{ flex: 1, minWidth: 0 }}>
      <Text variant="meta" color={t.textSecondary} style={{ fontSize: 26, marginBottom: 18 }}>
        {title}
      </Text>
      {items.map((item, i) => (
        <div key={item} style={{ display: "flex", gap: 18, alignItems: "baseline", marginBottom: 10 }}>
          <Text variant="meta" color={t.textSecondary} style={{ width: 22, fontSize: 26 }}>
            {i + 1}
          </Text>
          <Text
            variant="body"
            style={{ fontSize: 36, fontWeight: 500, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}
          >
            {item}
          </Text>
        </div>
      ))}
    </div>
  );
};

const CardBody = ({ stats }: Pick<WrappedProps, "stats">) => {
  const { t } = useTheme();
  const ramp = useRamp("purple", "blue", "green");
  const gh = stats.github;
  const ai = stats.ai;
  const hours = gh?.hours.some((h) => h > 0) ? gh.hours : ai?.hours;
  const persona = hours ? personaFor(hours) : null;
  const peak = hours ? hours.indexOf(Math.max(...hours)) : null;

  const hero: { label: string; value: string; color: string }[] = [];
  if (gh) hero.push({ label: "Commits", value: formatInt(gh.commits), color: t.accents.yellow });
  if (ai) hero.push({ label: "AI tokens", value: shortCompact(ai.totalTokens), color: t.accents.green });
  if (hero.length < 2 && gh) hero.push({ label: "Pull requests", value: formatInt(gh.prsOpened), color: t.accents.blue });
  if (hero.length < 2 && ai) hero.push({ label: "API cost", value: `$${formatInt(ai.estCostUsd)}`, color: t.accents.orange });

  const stats6: { label: string; value: string; sub?: string }[] = [];
  if (gh) {
    stats6.push({ label: "Pull requests", value: `${formatInt(gh.prsOpened)} opened`, sub: `${formatInt(gh.prsMerged)} merged` });
    stats6.push({ label: "Active days", value: formatInt(gh.activeDays), sub: `longest streak ${gh.longestStreak} days` });
  }
  if (ai) {
    stats6.push({ label: "At API prices", value: `$${formatInt(ai.estCostUsd)}`, sub: "estimated" });
    stats6.push({
      label: "AI sessions",
      value: formatInt(ai.sessions),
      sub: ai.longestSession ? `longest ${formatDuration(ai.longestSession.minutes)}` : undefined,
    });
  }
  const favoriteDay = gh ? WEEKDAYS[gh.weekdays.indexOf(Math.max(...gh.weekdays))] : null;
  if (peak !== null) {
    stats6.push({ label: "Peak hour", value: formatHour(peak), sub: favoriteDay ? `favorite day ${favoriteDay}` : undefined });
  }
  if (gh?.topRepos[0]) {
    stats6.push({ label: "Top repo", value: repoName(gh.topRepos[0].name), sub: `${formatInt(gh.topRepos[0].commits)} commits` });
  } else if (ai?.projects[0]) {
    stats6.push({ label: "Most vibed project", value: ai.projects[0].name });
  }

  const lists: { title: string; items: string[] }[] = [];
  if (gh?.languages.length) lists.push({ title: "Top languages", items: gh.languages.slice(0, 3).map((l) => l.name) });
  if (ai?.models.length) lists.push({ title: "Top models", items: ai.models.slice(0, 3).map((m) => prettyModel(m.name)) });

  return (
    <AbsoluteFill style={{ backgroundColor: t.background, color: t.foreground, overflow: "hidden" }}>
      <AbsoluteFill>
        <FrameDither
          field={BLOBS}
          palette={ramp}
          uniforms={{ intro: 0.85, blobA: [1.22, 1.14], blobB: [-0.06, -0.04], blobSize: 0.2 }}
          offset={7}
        />
      </AbsoluteFill>
      <AbsoluteFill style={{ padding: "72px 80px 0", display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", justifyContent: "space-between" }}>
          <Text variant="meta" style={{ fontSize: 28, fontFamily: fonts.mono }}>
            coding wrapped
          </Text>
          <Text variant="meta" color={t.textSecondary} style={{ fontSize: 28 }}>
            {stats.year}
          </Text>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 36, marginTop: 72 }}>
          <div style={{ width: 176, height: 176, flex: "none" }}>
            {stats.user.avatar ? (
              <DitherAvatar
                src={stats.user.avatar}
                size={176}
                cells={72}
                paper={mixHex(t.background, t.foreground, 0.06)}
                ink={t.accents.purple}
                fadeFrom={1}
                vignette={false}
                duration={1}
              />
            ) : (
              <Identicon seed={stats.user.login} size={176} color={t.accents.purple} />
            )}
          </div>
          <div style={{ minWidth: 0 }}>
            <Text variant="headline" style={{ fontSize: 76 }}>
              {stats.user.name}
            </Text>
            <Text variant="meta" color={t.textSecondary} style={{ fontSize: 28 }}>
              {stats.user.login !== "you" ? `@${stats.user.login}` : "my year in code"}
              {persona ? ` · ${persona.name}` : ""}
            </Text>
          </div>
        </div>

        <div style={{ display: "flex", gap: 40, marginTop: 72 }}>
          {hero.map((h) => (
            <div key={h.label} style={{ flex: 1, minWidth: 0 }}>
              <Text variant="meta" color={t.textSecondary} style={{ fontSize: 26 }}>
                {h.label}
              </Text>
              <Text variant="pixel" color={h.color} style={{ fontSize: 150, marginTop: 8 }}>
                {h.value}
              </Text>
            </div>
          ))}
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", columnGap: 40, marginTop: 56 }}>
          {stats6.slice(0, 6).map((s) => (
            <Stat key={s.label} {...s} />
          ))}
        </div>

        {lists.length > 0 && (
          <div style={{ display: "flex", gap: 40, marginTop: 48 }}>
            {lists.map((l) => (
              <List key={l.title} {...l} />
            ))}
          </div>
        )}

        {gh && gh.activeDays > 0 && (
          <div style={{ marginTop: 56 }}>
            <Text variant="meta" color={t.textSecondary} style={{ fontSize: 26, marginBottom: 18 }}>
              {stats.year} on GitHub
            </Text>
            <Heatmap calendar={gh.calendar} year={stats.year} color={t.accents.green} at={0} strips={1} cell={920 / 270} />
          </div>
        )}
      </AbsoluteFill>
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 64, textAlign: "center" }}>
        <Text variant="meta" color={t.foreground} style={{ fontSize: 28 }}>
          npx coding-wrapped
        </Text>
      </div>
    </AbsoluteFill>
  );
};

export const Card = ({ stats }: WrappedProps) => (
  <ThemeProvider theme="dark">
    <AbsoluteFill style={{ backgroundColor: tokensFor().background }}>
      <CardBody stats={stats} />
    </AbsoluteFill>
  </ThemeProvider>
);
