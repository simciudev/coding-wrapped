import { useCurrentFrame } from "remotion";

import type { GithubStats, WrappedStats } from "../../shared/types";
import { DitherAvatar } from "../dither/DitherAvatar";
import { BLOBS, CONTOURS, RINGS, RISE } from "../dither/fields";
import { PixelCanvas, threshold } from "../dither/PixelCanvas";
import { formatDay, formatHour, formatInt, monthName, repoName } from "../format";
import { clamp01, progress } from "../motion";
import { mixHex } from "../theme";
import type { AccentName } from "../theme";
import {
  Column,
  Counter,
  DitherBar,
  Identicon,
  Reveal,
  SceneFill,
  Text,
  Typewriter,
  useRamp,
  useTheme,
} from "../components/ui";
import { Field } from "./Background";


export const IntroScene = ({ stats }: { stats: WrappedStats }) => {
  const { t } = useTheme();
  const ramp = useRamp("purple", "blue", "green");
  return (
    <SceneFill>
      <Field field={RINGS} palette={ramp} uniforms={{ ringsReach: 0.42, ringsTop: 1, ringsBottom: 1 }} grow={50} />
      <Column style={{ alignItems: "center", textAlign: "center" }}>
        <Reveal at={6}>
          <Text variant="meta" color={t.textSecondary}>
            <Typewriter text="$ npx coding-wrapped" at={8} />
          </Text>
        </Reveal>
        <div style={{ height: 56 }} />
        <Reveal at={40}>
          <Text variant="display" color={t.accents.purple}>
            Buckle up,
          </Text>
        </Reveal>
        <Reveal at={48}>
          <Text variant="display" color={t.accents.purple}>
            {stats.user.name}
          </Text>
        </Reveal>
        <div style={{ height: 40 }} />
        <Reveal at={70}>
          <Text variant="body" color={t.textSecondary}>
            Your {stats.year} in code is ready.
          </Text>
        </Reveal>
      </Column>
    </SceneFill>
  );
};


export const FirstCommitScene = ({ stats, gh }: { stats: WrappedStats; gh: GithubStats }) => {
  const { t } = useTheme();
  const first = gh.firstCommit!;
  const date = new Date(first.date);
  const day = `${monthName(date.getMonth())} ${date.getDate()}`;
  const time = `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
  const ramp = useRamp("orange", "red");
  return (
    <SceneFill>
      {stats.user.avatar ? (
        <div style={{ position: "absolute", top: 0, left: 0 }}>
          <DitherAvatar
            src={stats.user.avatar}
            size={1080}
            paper={t.background}
            ink={mixHex(t.background, t.foreground, 0.55)}
            fadeFrom={0.42}
            duration={60}
          />
        </div>
      ) : (
        <Field field={RINGS} palette={ramp} uniforms={{ ringsReach: 0.6, ringsTop: 1, ringsBottom: 0 }} />
      )}
      <Column justify="flex-end" style={{ alignItems: "center", textAlign: "center" }}>
        <Reveal at={20}>
          <Text variant="body" color={t.accents.orange}>
            It all started on
          </Text>
        </Reveal>
        <div style={{ height: 16 }} />
        <Reveal at={28}>
          <Text variant="headline" color={t.accents.orange}>
            {day}
          </Text>
        </Reveal>
        <Reveal at={36}>
          <Text variant="pixel" color={t.accents.orange} style={{ fontSize: 200 }}>
            {time}
          </Text>
        </Reveal>
        <div style={{ height: 48 }} />
        <Reveal at={56}>
          <Text variant="meta" color={t.foreground} style={{ maxWidth: 860 }}>
            <Typewriter text={`"${truncate(first.message, 56)}"`} at={58} cps={40} caret={false} />
          </Text>
        </Reveal>
        <div style={{ height: 12 }} />
        <Reveal at={64}>
          <Text variant="meta" color={t.textSecondary}>
            {first.repo}
          </Text>
        </Reveal>
      </Column>
    </SceneFill>
  );
};

const truncate = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);


export const CommitsScene = ({ gh }: { gh: GithubStats }) => {
  const { t } = useTheme();
  const ramp = useRamp("red", "orange", "blue");
  const big = gh.commits >= 10000 ? 220 : 300;
  return (
    <SceneFill>
      <Field field={BLOBS} palette={ramp} uniforms={{ blobA: [0.04, 0.98], blobB: [0.96, -0.02], blobSize: 0.36 }} />
      <Column style={{ alignItems: "center", textAlign: "center" }}>
        <Reveal at={6}>
          <Text variant="title" color={t.accents.yellow}>
            You shipped
          </Text>
        </Reveal>
        <div style={{ height: 24 }} />
        <Reveal at={12} distance={80}>
          <Text variant="pixel" color={t.accents.yellow} style={{ fontSize: big }}>
            <Counter value={gh.commits} at={12} duration={50} format={formatInt} />
          </Text>
        </Reveal>
        <div style={{ height: 24 }} />
        <Reveal at={22}>
          <Text variant="title" color={t.accents.yellow}>
            commits
          </Text>
        </Reveal>
        <div style={{ height: 64 }} />
        <Reveal at={60}>
          <Text variant="body" color={t.textSecondary}>
            across {gh.reposContributed} {gh.reposContributed === 1 ? "repository" : "repositories"}
            {gh.topCommitWord ? `, and "${gh.topCommitWord.word}" started ${formatInt(gh.topCommitWord.count)} of them` : ""}
          </Text>
        </Reveal>
      </Column>
    </SceneFill>
  );
};


export const Heatmap = ({
  calendar,
  year,
  color,
  at,
  strips = 2,
  cell = 7,
}: {
  calendar: number[];
  year: number;
  color: string;
  at: number;
  strips?: 1 | 2;
  cell?: number;
}) => {
  const frame = useCurrentFrame();
  const { t } = useTheme();
  const sub = 4;
  const gap = 1;
  const block = sub + gap;
  const weeks = strips === 2 ? 27 : 54;
  const cols = weeks * block;
  const rows = 7 * block;
  const offset = (new Date(year, 0, 1).getDay() + 6) % 7;
  const max = Math.max(1, ...calendar);
  const sweep = progress(frame, at, 50);
  const empty = mixHex(t.background, t.foreground, 0.08);

  const strip = (half: number) => (
    <PixelCanvas
      cols={cols}
      rows={rows}
      cell={cell}
      deps={[sweep, half, color]}
      paint={(x, y) => {
        const wx = Math.floor(x / block);
        const dy = Math.floor(y / block);
        if (x % block === sub || y % block === sub) return null;
        const slot = (half * weeks + wx) * 7 + dy - offset;
        if (slot < 0 || slot >= calendar.length) return null;
        const reveal = clamp01(sweep * 1.4 - (wx / weeks) * 0.4);
        const level = calendar[slot] > 0 ? 0.25 + 0.75 * Math.sqrt(calendar[slot] / max) : 0;
        if (level * reveal > threshold(x, y, "bayer4")) return color;
        return reveal > 0.05 ? empty : null;
      }}
    />
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
      {Array.from({ length: strips }, (_, i) => (
        <div key={i}>{strip(i)}</div>
      ))}
    </div>
  );
};

export const CalendarScene = ({ stats, gh }: { stats: WrappedStats; gh: GithubStats }) => {
  const { t } = useTheme();
  const ramp = useRamp("green");
  return (
    <SceneFill>
      <Field
        field={CONTOURS}
        palette={ramp}
        uniforms={{ contourCentre: 0.5, contourClear: 0.3 }}
        intensity={0.7}
      />
      <Column style={{ gap: 0 }}>
        <Reveal at={4}>
          <Text variant="body" color={t.accents.green}>
            You showed up on
          </Text>
        </Reveal>
        <Reveal at={10}>
          <Text variant="headline" color={t.foreground}>
            <Counter value={gh.activeDays} at={10} duration={40} format={formatInt} /> days this year
          </Text>
        </Reveal>
        <div style={{ height: 72 }} />
        <Heatmap calendar={gh.calendar} year={stats.year} color={t.accents.green} at={18} />
        <div style={{ height: 72 }} />
        <StatRow at={60} label="Longest streak" value={`${gh.longestStreak} days`} />
        {gh.busiestDay && (
          <StatRow
            at={68}
            label="Busiest day"
            value={`${formatDay(gh.busiestDay.date)}, ${gh.busiestDay.count} contributions`}
          />
        )}
      </Column>
    </SceneFill>
  );
};

export const StatRow = ({ label, value, at }: { label: string; value: string; at: number }) => {
  const { t } = useTheme();
  return (
    <Reveal at={at} distance={24}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "baseline",
          gap: 32,
          padding: "26px 0",
          borderTop: `2px solid ${t.border}`,
        }}
      >
        <Text variant="meta" color={t.textSecondary}>
          {label}
        </Text>
        <Text variant="body" color={t.foreground} style={{ textAlign: "right" }}>
          {value}
        </Text>
      </div>
    </Reveal>
  );
};


export const PullRequestsScene = ({ gh }: { gh: GithubStats }) => {
  const { t } = useTheme();
  const ramp = useRamp("blue", "green");
  const rows: { label: string; value: number; accent: AccentName }[] = [
    { label: "pull requests opened", value: gh.prsOpened, accent: "blue" },
    { label: "merged", value: gh.prsMerged, accent: "green" },
    { label: "reviews given", value: gh.reviews, accent: "purple" },
    { label: "issues opened", value: gh.issues, accent: "orange" },
  ].filter((r) => r.value > 0) as { label: string; value: number; accent: AccentName }[];
  const rate = gh.prsOpened > 0 ? Math.min(1, gh.prsMerged / gh.prsOpened) : 0;
  return (
    <SceneFill>
      <Field field={RISE} palette={ramp} uniforms={{ riseHeight: 0.3 }} intensity={0.9} />
      <Column justify="flex-start" style={{ paddingTop: 300 }}>
        <Reveal at={4}>
          <Text variant="headline">Pull requests, reviewed and shipped</Text>
        </Reveal>
        <div style={{ height: 80 }} />
        {rows.map((row, i) => (
          <Reveal key={row.label} at={16 + i * 8}>
            <div style={{ display: "flex", alignItems: "baseline", gap: 28, marginBottom: 28 }}>
              <Text variant="pixel" color={t.accents[row.accent]} style={{ fontSize: 150, minWidth: 330 }}>
                <Counter value={row.value} at={16 + i * 8} duration={40} format={formatInt} />
              </Text>
              <Text variant="body" color={t.foreground}>
                {row.label}
              </Text>
            </div>
          </Reveal>
        ))}
        {gh.prsOpened > 0 && gh.prsMerged > 0 && (
          <>
            <div style={{ height: 40 }} />
            <Reveal at={60}>
              <Text variant="meta" color={t.textSecondary} style={{ marginBottom: 20 }}>
                {Math.round(rate * 100)}% merge rate
              </Text>
              <DitherBar value={rate} width={888} color={t.accents.green} at={64} />
            </Reveal>
          </>
        )}
      </Column>
    </SceneFill>
  );
};


const LANGUAGE_ACCENTS: AccentName[] = ["blue", "pink", "yellow", "green", "purple", "orange"];

export const LanguagesScene = ({ gh }: { gh: GithubStats }) => {
  const { t } = useTheme();
  const ramp = useRamp("pink", "purple");
  const langs = gh.languages.slice(0, 5);
  const top = langs[0]?.value ?? 1;
  return (
    <SceneFill>
      <Field field={BLOBS} palette={ramp} uniforms={{ blobA: [0.95, 0.97], blobB: [0.02, 0.02], blobSize: 0.32 }} intensity={0.85} />
      <Column>
        <Reveal at={4}>
          <Text variant="body" color={t.accents.pink}>
            You spoke mostly
          </Text>
        </Reveal>
        <Reveal at={10}>
          <Text variant="display" color={t.foreground}>
            {langs[0]?.name ?? "code"}
          </Text>
        </Reveal>
        <div style={{ height: 88 }} />
        {langs.map((lang, i) => (
          <Reveal key={lang.name} at={24 + i * 7} distance={28}>
            <div style={{ marginBottom: 36 }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 14 }}>
                <Text variant="title" style={{ fontSize: 44 }}>
                  {lang.name}
                </Text>
                <Text variant="meta" color={t.textSecondary}>
                  {Math.max(1, Math.round(lang.value * 100))}%
                </Text>
              </div>
              <DitherBar
                value={lang.value / top}
                width={888}
                height={30}
                color={t.accents[LANGUAGE_ACCENTS[i % LANGUAGE_ACCENTS.length]]}
                at={28 + i * 7}
              />
            </div>
          </Reveal>
        ))}
      </Column>
    </SceneFill>
  );
};


export const ReposScene = ({ gh }: { gh: GithubStats }) => {
  const { t } = useTheme();
  const ramp = useRamp("orange", "pink");
  return (
    <SceneFill>
      <Field field={RISE} palette={ramp} uniforms={{ riseHeight: 0.2 }} intensity={0.8} offset={9} />
      <Column justify="flex-start" style={{ paddingTop: 280 }}>
        <Reveal at={4}>
          <Text variant="headline" color={t.accents.orange}>
            Your most-committed repos
          </Text>
        </Reveal>
        <div style={{ height: 72 }} />
        {gh.topRepos.map((repo, i) => (
          <Reveal key={repo.name} at={16 + i * 7} distance={32}>
            <div style={{ display: "flex", alignItems: "center", gap: 36, marginBottom: 36 }}>
              <Text variant="meta" color={t.textSecondary} style={{ width: 36, textAlign: "right" }}>
                {i + 1}
              </Text>
              <Identicon seed={repo.name} size={168} color={t.accents[LANGUAGE_ACCENTS[(i + 2) % 6]]} at={18 + i * 7} />
              <div style={{ minWidth: 0, flex: 1 }}>
                <Text
                  variant="title"
                  color={t.accents.orange}
                  style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}
                >
                  {repoName(repo.name)}
                </Text>
                <Text variant="meta" color={t.textSecondary}>
                  {formatInt(repo.commits)} commits{repo.language ? ` · ${repo.language}` : ""}
                </Text>
              </div>
            </div>
          </Reveal>
        ))}
      </Column>
    </SceneFill>
  );
};


export const personaFor = (hours: number[]) => {
  const peak = hours.indexOf(Math.max(...hours));
  if (peak >= 22 || peak <= 4) return { name: "Night owl", line: "Your best code ships after dark." };
  if (peak <= 9) return { name: "Early bird", line: "Commits before coffee." };
  if (peak <= 17) return { name: "Daylight dev", line: "Office hours, maximum output." };
  return { name: "Evening hacker", line: "Dinner, then git push." };
};

const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

const HourBars = ({ hours, color, at }: { hours: number[]; color: string; at: number }) => {
  const frame = useCurrentFrame();
  const { t } = useTheme();
  const max = Math.max(1, ...hours);
  const peak = hours.indexOf(max);
  const cell = 6;
  const barW = 5;
  const gapW = 1;
  const cols = 24 * (barW + gapW) * 1;
  const rows = 64;
  const grow = progress(frame, at, 40);
  const dim = mixHex(t.background, t.foreground, 0.35);
  return (
    <PixelCanvas
      cols={cols}
      rows={rows}
      cell={cell}
      deps={[grow, color, dim]}
      paint={(x, y) => {
        const hour = Math.floor(x / (barW + gapW));
        if (x % (barW + gapW) >= barW) return null;
        const h = (hours[hour] / max) * rows * grow;
        const fromBottom = rows - y;
        if (fromBottom > h) return fromBottom <= 1 ? mixHex(t.background, t.foreground, 0.15) : null;
        const c = hour === peak ? color : dim;
        const top = h - fromBottom;
        if (top < 6 && top / 6 < threshold(x, y, "bayer4")) return null;
        return c;
      }}
    />
  );
};

export const ClockScene = ({ gh }: { gh: GithubStats }) => {
  const { t } = useTheme();
  const ramp = useRamp("blue", "purple");
  const peak = gh.hours.indexOf(Math.max(...gh.hours));
  const persona = personaFor(gh.hours);
  const favDay = WEEKDAYS[gh.weekdays.indexOf(Math.max(...gh.weekdays))];
  return (
    <SceneFill>
      <Field field={CONTOURS} palette={ramp} uniforms={{ contourCentre: 0.62, contourClear: 0.38 }} intensity={0.75} offset={20} />
      <Column>
        <Reveal at={4}>
          <Text variant="body" color={t.accents.blue}>
            You code most at
          </Text>
        </Reveal>
        <Reveal at={10} distance={70}>
          <Text variant="pixel" color={t.accents.blue} style={{ fontSize: 260 }}>
            {formatHour(peak)}
          </Text>
        </Reveal>
        <div style={{ height: 48 }} />
        <HourBars hours={gh.hours} color={t.accents.blue} at={20} />
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 16 }}>
          {["00", "06", "12", "18", "23"].map((h) => (
            <Text key={h} variant="meta" color={t.textSecondary} style={{ fontSize: 24 }}>
              {h}
            </Text>
          ))}
        </div>
        <div style={{ height: 80 }} />
        <Reveal at={56}>
          <Text variant="headline">{persona.name}.</Text>
        </Reveal>
        <Reveal at={62}>
          <Text variant="body" color={t.textSecondary}>
            {persona.line} Favorite day: {favDay}.
          </Text>
        </Reveal>
      </Column>
    </SceneFill>
  );
};
