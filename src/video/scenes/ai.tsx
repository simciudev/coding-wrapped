import type { AiStats, WrappedStats } from "../../shared/types";
import { DitherAvatar } from "../dither/DitherAvatar";
import { BLOBS, HORIZON, RINGS, RISE } from "../dither/fields";
import { compact, formatDay, formatDuration, formatInt, prettyModel, shortCompact } from "../format";
import { mixHex } from "../theme";
import type { AccentName } from "../theme";
import {
  Column,
  Counter,
  DitherBar,
  Identicon,
  Reveal,
  Scramble,
  SceneFill,
  Text,
  Typewriter,
  useRamp,
  useTheme,
} from "../components/ui";
import { Field } from "./Background";
import { personaFor, StatRow } from "./github";


export const AiChapterScene = () => {
  const { t } = useTheme();
  const ramp = useRamp("pink", "purple", "orange");
  return (
    <SceneFill>
      <Field field={HORIZON} palette={ramp} grow={45} />
      <Column justify="flex-start" style={{ paddingTop: 250, alignItems: "center", textAlign: "center" }}>
        <Reveal at={10}>
          <Text variant="meta" color={t.textSecondary}>
            <Typewriter text="> entering vibe mode" at={12} />
          </Text>
        </Reveal>
        <div style={{ height: 48 }} />
        <Reveal at={36}>
          <Text variant="display" color={t.accents.pink}>
            Then the machines
          </Text>
        </Reveal>
        <Reveal at={44}>
          <Text variant="display" color={t.accents.pink}>
            joined in
          </Text>
        </Reveal>
      </Column>
    </SceneFill>
  );
};


const WAR_AND_PEACE_TOKENS = 780_000;

export const TokensScene = ({ ai }: { ai: AiStats }) => {
  const { t } = useTheme();
  const ramp = useRamp("blue", "green");
  const big = compact(ai.totalTokens);
  const parts: { label: string; value: number; accent: AccentName }[] = [
    { label: "Cache reads", value: ai.cacheReadTokens, accent: "blue" },
    { label: "Cache writes", value: ai.cacheWriteTokens, accent: "purple" },
    { label: "Output", value: ai.outputTokens, accent: "green" },
    { label: "Fresh input", value: ai.inputTokens, accent: "orange" },
  ].filter((p) => p.value > 0) as { label: string; value: number; accent: AccentName }[];
  const max = Math.max(...parts.map((p) => p.value), 1);
  const copies = Math.round(ai.totalTokens / WAR_AND_PEACE_TOKENS);
  const numeric = Number(big.value);
  const decimals = big.value.includes(".") ? big.value.split(".")[1].length : 0;
  return (
    <SceneFill>
      <Field field={BLOBS} palette={ramp} uniforms={{ blobA: [0.02, 0.98], blobB: [0.98, 0.02], blobSize: 0.36 }} intensity={0.9} offset={4} />
      <Column>
        <Reveal at={4}>
          <Text variant="body" color={t.accents.green}>
            Your models read and wrote
          </Text>
        </Reveal>
        <Reveal at={10} distance={80}>
          <Text variant="pixel" color={t.accents.green} style={{ fontSize: 300 }}>
            <Counter value={numeric} at={10} duration={50} format={(n) => n.toFixed(decimals)} />
          </Text>
        </Reveal>
        <Reveal at={18}>
          <Text variant="headline" color={t.accents.green}>
            {big.unit} tokens
          </Text>
        </Reveal>
        <div style={{ height: 80 }} />
        {parts.map((part, i) => (
          <Reveal key={part.label} at={34 + i * 6} distance={24}>
            <div style={{ display: "flex", alignItems: "center", gap: 28, marginBottom: 22 }}>
              <Text variant="meta" color={t.textSecondary} style={{ width: 230 }}>
                {part.label}
              </Text>
              <div style={{ flex: 1 }}>
                <DitherBar value={part.value / max} width={480} height={24} color={t.accents[part.accent]} at={38 + i * 6} />
              </div>
              <Text variant="meta" color={t.foreground} style={{ width: 130, textAlign: "right" }}>
                {shortCompact(part.value)}
              </Text>
            </div>
          </Reveal>
        ))}
        {copies >= 2 && (
          <>
            <div style={{ height: 44 }} />
            <Reveal at={64}>
              <Text variant="body" color={t.textSecondary}>
                That's about {formatInt(copies)} copies of War and Peace.
              </Text>
            </Reveal>
          </>
        )}
      </Column>
    </SceneFill>
  );
};


const MODEL_ACCENTS: AccentName[] = ["purple", "blue", "green", "orange", "pink"];

export const ModelScene = ({ ai }: { ai: AiStats }) => {
  const { t } = useTheme();
  const ramp = useRamp("purple", "pink");
  const total = ai.models.reduce((sum, m) => sum + m.value, 0) || 1;
  const [top, ...rest] = ai.models;
  const name = prettyModel(top.name);
  const share = Math.round((top.value / total) * 100);
  return (
    <SceneFill>
      <Field field={RINGS} palette={ramp} uniforms={{ ringsReach: 0.4, ringsTop: 1, ringsBottom: 0 }} intensity={0.85} offset={13} />
      <Column>
        <Reveal at={4}>
          <Text variant="body" color={t.accents.purple}>
            Your most-used model
          </Text>
        </Reveal>
        <div style={{ height: 12 }} />
        <Reveal at={8}>
          <Text variant="display" color={t.foreground} style={{ fontSize: name.length > 16 ? 104 : 124 }}>
            <Scramble text={name} at={8} duration={34} />
          </Text>
        </Reveal>
        <div style={{ height: 20 }} />
        <Reveal at={40}>
          <Text variant="body" color={t.textSecondary}>
            {share}% of your tokens went through it
          </Text>
        </Reveal>
        <div style={{ height: 80 }} />
        {[top, ...rest].slice(0, 5).map((model, i) => (
          <Reveal key={model.name} at={46 + i * 6} distance={24}>
            <div style={{ marginBottom: 26 }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 12 }}>
                <Text variant="meta" color={i === 0 ? t.foreground : t.textSecondary}>
                  {model.name}
                </Text>
                <Text variant="meta" color={t.textSecondary}>
                  {shortCompact(model.value)}
                </Text>
              </div>
              <DitherBar
                value={model.value / top.value}
                width={888}
                height={24}
                color={t.accents[MODEL_ACCENTS[i % MODEL_ACCENTS.length]]}
                at={50 + i * 6}
              />
            </div>
          </Reveal>
        ))}
      </Column>
    </SceneFill>
  );
};


export const ToolsScene = ({ ai }: { ai: AiStats }) => {
  const { t } = useTheme();
  const ramp = useRamp("orange", "yellow");
  const max = Math.max(...ai.tools.map((tool) => tool.tokens), 1);
  const solo = ai.tools.length === 1;
  return (
    <SceneFill>
      <Field field={RISE} palette={ramp} uniforms={{ riseHeight: 0.24 }} intensity={0.8} offset={31} />
      <Column justify="flex-start" style={{ paddingTop: 320 }}>
        <Reveal at={4}>
          <Text variant="headline" color={t.accents.orange}>
            {solo ? `One tool, all year: ${ai.tools[0].name}` : "Your AI crew"}
          </Text>
        </Reveal>
        <div style={{ height: 80 }} />
        {ai.tools.slice(0, 6).map((tool, i) => (
          <Reveal key={tool.name} at={14 + i * 7} distance={28}>
            <div style={{ display: "flex", alignItems: "center", gap: 32, marginBottom: 40 }}>
              <Identicon seed={tool.name} size={120} color={t.accents[MODEL_ACCENTS[(i + 3) % 5]]} at={16 + i * 7} />
              <div style={{ flex: 1 }}>
                <Text variant="title" style={{ fontSize: 48 }}>
                  {tool.name}
                </Text>
                <Text variant="meta" color={t.textSecondary} style={{ marginBottom: 14 }}>
                  {formatInt(tool.sessions)} sessions · {shortCompact(tool.tokens)} tokens
                </Text>
                <DitherBar value={tool.tokens / max} width={700} height={18} color={t.accents.orange} at={20 + i * 7} />
              </div>
            </div>
          </Reveal>
        ))}
      </Column>
    </SceneFill>
  );
};


export const HabitsScene = ({ ai }: { ai: AiStats }) => {
  const { t } = useTheme();
  const ramp = useRamp("green", "blue");
  return (
    <SceneFill>
      <Field field={BLOBS} palette={ramp} uniforms={{ blobA: [0.98, 0.95], blobB: [0.0, 0.05], blobSize: 0.3 }} intensity={0.8} offset={40} />
      <Column>
        <Reveal at={4}>
          <Text variant="body" color={t.accents.green}>
            You talked to AI on
          </Text>
        </Reveal>
        <Reveal at={10}>
          <Text variant="headline">
            <Counter value={ai.activeDays} at={10} duration={36} format={formatInt} /> days,{" "}
            <Counter value={ai.sessions} at={10} duration={36} format={formatInt} /> sessions
          </Text>
        </Reveal>
        <div style={{ height: 80 }} />
        <StatRow at={30} label="Model replies" value={formatInt(ai.messages)} />
        {ai.longestSession && (
          <StatRow
            at={38}
            label="Longest session"
            value={`${formatDuration(ai.longestSession.minutes)} in ${ai.longestSession.project}`}
          />
        )}
        {ai.busiestDay && (
          <StatRow
            at={46}
            label="Busiest day"
            value={`${formatDay(ai.busiestDay.date)}, ${shortCompact(ai.busiestDay.tokens)} tokens`}
          />
        )}
        {ai.projects[0] && <StatRow at={54} label="Most vibed project" value={ai.projects[0].name} />}
      </Column>
    </SceneFill>
  );
};


const COST_ACCENTS: AccentName[] = ["yellow", "orange", "pink", "purple", "blue"];

export const CostScene = ({ ai }: { ai: AiStats }) => {
  const { t } = useTheme();
  const ramp = useRamp("yellow", "orange");
  const total = ai.estCostUsd;
  const costs = (ai.modelCosts ?? []).filter((m) => m.value >= 0.5).slice(0, 4);
  const max = costs[0]?.value ?? 1;
  const usd = (n: number) => `$${formatInt(n)}`;
  const comparison =
    total >= 40
      ? `That's ${formatInt(total / 20)} months of a $20 AI plan.`
      : total >= 5
        ? `That's about ${formatInt(total / 4.5)} coffees.`
        : null;
  const big = total >= 100_000 ? 200 : total >= 10_000 ? 240 : 300;
  return (
    <SceneFill>
      <Field
        field={BLOBS}
        palette={ramp}
        uniforms={{ blobA: [0.96, 0.97], blobB: [0.03, 0.03], blobSize: 0.34 }}
        intensity={0.9}
        offset={61}
      />
      <Column>
        <Reveal at={4}>
          <Text variant="body" color={t.accents.yellow}>
            At API prices, your tokens cost
          </Text>
        </Reveal>
        <Reveal at={12} distance={80}>
          <Text variant="pixel" color={t.accents.yellow} style={{ fontSize: big }}>
            <Counter value={total} at={12} duration={60} format={usd} />
          </Text>
        </Reveal>
        <Reveal at={24}>
          <Text variant="meta" color={t.textSecondary}>
            estimated from list prices per model
          </Text>
        </Reveal>
        <div style={{ height: 80 }} />
        {costs.map((model, i) => (
          <Reveal key={model.name} at={40 + i * 8} distance={24}>
            <div style={{ marginBottom: 26 }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 12 }}>
                <Text variant="meta" color={i === 0 ? t.foreground : t.textSecondary}>
                  {model.name}
                </Text>
                <Text variant="meta" color={t.foreground}>
                  {usd(model.value)}
                </Text>
              </div>
              <DitherBar
                value={model.value / max}
                width={888}
                height={24}
                color={t.accents[COST_ACCENTS[i % COST_ACCENTS.length]]}
                at={44 + i * 8}
              />
            </div>
          </Reveal>
        ))}
        {comparison && (
          <>
            <div style={{ height: 40 }} />
            <Reveal at={80}>
              <Text variant="body" color={t.textSecondary}>
                {comparison}
              </Text>
            </Reveal>
          </>
        )}
      </Column>
    </SceneFill>
  );
};


export const SummaryScene = ({ stats }: { stats: WrappedStats }) => {
  const { t } = useTheme();
  const ramp = useRamp("purple", "green");
  const gh = stats.github;
  const ai = stats.ai;
  const persona = gh ? personaFor(gh.hours) : ai ? personaFor(ai.hours) : null;
  const columns: { title: string; items: string[] }[] = [];
  if (gh?.languages.length) columns.push({ title: "Top languages", items: gh.languages.slice(0, 3).map((l) => l.name) });
  if (ai?.models.length) columns.push({ title: "Top models", items: ai.models.slice(0, 3).map((m) => prettyModel(m.name)) });
  if (columns.length < 2 && gh?.topRepos.length) columns.push({ title: "Top repos", items: gh.topRepos.slice(0, 3).map((r) => r.name.split("/").pop()!) });
  const numbers: { label: string; value: string }[] = [];
  if (gh) numbers.push({ label: "Commits", value: formatInt(gh.commits) });
  if (ai) numbers.push({ label: "Tokens", value: shortCompact(ai.totalTokens) });
  if (gh && numbers.length < 2) numbers.push({ label: "Pull requests", value: formatInt(gh.prsOpened) });
  if (ai && numbers.length < 2) numbers.push({ label: "Sessions", value: formatInt(ai.sessions) });

  return (
    <SceneFill>
      <Field field={RINGS} palette={ramp} uniforms={{ ringsReach: 0.2, ringsTop: 1, ringsBottom: 1 }} intensity={0.9} offset={22} />
      <Column justify="center" style={{ padding: "200px 96px 180px" }}>
        <Reveal at={4}>
          <div style={{ display: "flex", alignItems: "center", gap: 36 }}>
            <div style={{ width: 200, height: 200, flex: "none" }}>
              {stats.user.avatar ? (
                <DitherAvatar
                  src={stats.user.avatar}
                  size={200}
                  cells={80}
                  paper={mixHex(t.background, t.foreground, 0.06)}
                  ink={t.accents.purple}
                  fadeFrom={1}
                  vignette={false}
                  duration={30}
                />
              ) : (
                <Identicon seed={stats.user.login} size={200} color={t.accents.purple} />
              )}
            </div>
            <div style={{ minWidth: 0 }}>
              <Text variant="headline" style={{ fontSize: 72 }}>
                {stats.user.name}
              </Text>
              <Text variant="meta" color={t.textSecondary}>
                @{stats.user.login} · {stats.year} wrapped
              </Text>
            </div>
          </div>
        </Reveal>
        <div style={{ height: 96 }} />
        <div style={{ display: "flex", gap: 48 }}>
          {columns.map((col, c) => (
            <div key={col.title} style={{ flex: 1, minWidth: 0 }}>
              <Reveal at={14 + c * 6}>
                <Text variant="meta" color={t.textSecondary} style={{ marginBottom: 20 }}>
                  {col.title}
                </Text>
              </Reveal>
              {col.items.map((item, i) => (
                <Reveal key={item} at={18 + c * 6 + i * 5} distance={20}>
                  <div style={{ display: "flex", gap: 20, alignItems: "baseline", marginBottom: 14 }}>
                    <Text variant="meta" color={t.textSecondary} style={{ width: 24 }}>
                      {i + 1}
                    </Text>
                    <Text
                      variant="body"
                      style={{ fontWeight: 500, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}
                    >
                      {item}
                    </Text>
                  </div>
                </Reveal>
              ))}
            </div>
          ))}
        </div>
        <div style={{ height: 72 }} />
        <div style={{ display: "flex", gap: 48 }}>
          {numbers.map((n, i) => (
            <Reveal key={n.label} at={40 + i * 6} style={{ flex: 1 }}>
              <Text variant="meta" color={t.textSecondary}>
                {n.label}
              </Text>
              <Text variant="pixel" color={t.accents.green} style={{ fontSize: 120 }}>
                {n.value}
              </Text>
            </Reveal>
          ))}
        </div>
        {persona && (
          <>
            <div style={{ height: 64 }} />
            <Reveal at={56}>
              <Text variant="meta" color={t.textSecondary}>
                Coding personality
              </Text>
              <Text variant="title" color={t.accents.purple} style={{ fontSize: 64 }}>
                {persona.name}
              </Text>
            </Reveal>
          </>
        )}
      </Column>
    </SceneFill>
  );
};


export const OutroScene = ({ stats }: { stats: WrappedStats }) => {
  const { t } = useTheme();
  const ramp = useRamp("green", "blue", "purple");
  return (
    <SceneFill>
      <Field field={RINGS} palette={ramp} uniforms={{ ringsReach: 0.5, ringsTop: 1, ringsBottom: 1 }} grow={30} offset={50} />
      <Column style={{ alignItems: "center", textAlign: "center" }}>
        <Reveal at={8}>
          <Text variant="display" color={t.accents.green}>
            That's a wrap,
          </Text>
        </Reveal>
        <Reveal at={14}>
          <Text variant="display" color={t.accents.green}>
            {stats.user.name}
          </Text>
        </Reveal>
        <div style={{ height: 40 }} />
        <Reveal at={30}>
          <Text variant="body" color={t.textSecondary}>
            See you in {stats.year + 1}.
          </Text>
        </Reveal>
        <div style={{ height: 72 }} />
        <Reveal at={44}>
          <Text variant="meta" color={t.foreground}>
            <Typewriter text="npx coding-wrapped" at={46} />
          </Text>
        </Reveal>
      </Column>
    </SceneFill>
  );
};
