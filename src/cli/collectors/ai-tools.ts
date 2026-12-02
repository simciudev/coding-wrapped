import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import type { AiAccumulator } from "./ai-accumulator.js";
import {
  appDataDirs,
  eachLine,
  existing,
  findFiles,
  home,
  num,
  projectName,
  tryJson,
} from "./fs-utils.js";

export interface CollectorResult {
  tool: string;
  events: number;
  found: boolean;
  note?: string;
}

type Collector = (acc: AiAccumulator, since: Date) => Promise<CollectorResult>;

const counted = async (acc: AiAccumulator, tool: string, run: () => Promise<boolean>): Promise<CollectorResult> => {
  const before = acc.count;
  const found = await run();
  return { tool, events: acc.count - before, found };
};


const claudeCode: Collector = (acc, since) =>
  counted(acc, "Claude Code", async () => {
    const roots = existing([
      ...(process.env.CLAUDE_CONFIG_DIR?.split(",").map((dir) => path.join(dir.trim(), "projects")) ?? []),
      path.join(home, ".claude", "projects"),
      path.join(home, ".config", "claude", "projects"),
    ]);
    if (!roots.length) return false;
    for (const root of roots) {
      for (const file of await findFiles(root, (n) => n.endsWith(".jsonl"), since)) {
        await eachLine(file, (line) => {
          if (!line.includes('"usage"')) return;
          const entry = tryJson(line);
          const message = entry?.message;
          const usage = message?.usage;
          if (!usage || entry.type !== "assistant" || message.model === "<synthetic>") return;
          acc.add(
            {
              tool: "Claude Code",
              model: message.model,
              time: new Date(entry.timestamp),
              sessionId: entry.sessionId ?? file,
              project: projectName(entry.cwd),
              input: num(usage.input_tokens),
              output: num(usage.output_tokens),
              cacheRead: num(usage.cache_read_input_tokens),
              cacheWrite: num(usage.cache_creation_input_tokens),
            },
            message.id ? `cc:${message.id}:${entry.requestId ?? ""}` : undefined
          );
        });
      }
    }
    return true;
  });


const codex: Collector = (acc, since) =>
  counted(acc, "Codex", async () => {
    const base = process.env.CODEX_HOME ?? path.join(home, ".codex");
    const roots = existing([path.join(base, "sessions"), path.join(base, "archived_sessions")]);
    if (!roots.length) return false;
    for (const root of roots) {
      for (const file of await findFiles(root, (n) => n.endsWith(".jsonl"), since)) {
        let model = "gpt-5-codex";
        let cwd: string | undefined;
        let sessionId = path.basename(file);
        let lastTotal = -1;
        await eachLine(file, (line) => {
          const entry = tryJson(line);
          const payload = entry?.payload;
          if (!payload) return;
          if (entry.type === "session_meta") {
            cwd = payload.cwd ?? cwd;
            sessionId = payload.id ?? sessionId;
            model = payload.model ?? model;
            return;
          }
          if (entry.type === "turn_context") {
            model = payload.model ?? model;
            cwd = payload.cwd ?? cwd;
            return;
          }
          if (payload.type !== "token_count" || !payload.info) return;
          const total = payload.info.total_token_usage;
          if (total && num(total.total_tokens) === lastTotal) return;
          lastTotal = num(total?.total_tokens);
          const usage = payload.info.last_token_usage ?? total;
          if (!usage) return;
          const cached = num(usage.cached_input_tokens);
          acc.add({
            tool: "Codex",
            model,
            time: new Date(entry.timestamp),
            sessionId,
            project: projectName(cwd),
            input: Math.max(0, num(usage.input_tokens) - cached),
            output: num(usage.output_tokens),
            cacheRead: cached,
            cacheWrite: 0,
          });
        });
      }
    }
    return true;
  });


const geminiMessages = (value: unknown, out: any[]) => {
  if (!value || typeof value !== "object") return;
  if (Array.isArray(value)) {
    for (const item of value) geminiMessages(item, out);
    return;
  }
  const obj = value as Record<string, any>;
  if (obj.type === "gemini" && obj.tokens) {
    out.push(obj);
    return;
  }
  for (const key of ["messages", "$set", "$push", "message"]) {
    if (key in obj) geminiMessages(obj[key], out);
  }
};

const gemini: Collector = (acc, since) =>
  counted(acc, "Gemini CLI", async () => {
    const root = path.join(home, ".gemini", "tmp");
    if (!existsSync(root)) return false;
    const files = await findFiles(root, (n) => /\.jsonl?$/.test(n) && !n.startsWith("logs"), since);
    for (const file of files) {
      if (!file.includes(`${path.sep}chats${path.sep}`)) continue;
      const projectDir = path.dirname(path.dirname(file));
      let project = projectName(projectDir);
      try {
        project = projectName(readFileSync(path.join(projectDir, ".project_root"), "utf8").trim());
      } catch {
      }
      const messages: any[] = [];
      if (file.endsWith(".jsonl")) {
        await eachLine(file, (line) => geminiMessages(tryJson(line), messages));
      } else {
        geminiMessages(tryJson(readFileSync(file, "utf8")), messages);
      }
      for (const m of messages) {
        const t = m.tokens;
        const cached = num(t.cached);
        acc.add(
          {
            tool: "Gemini CLI",
            model: m.model ?? "gemini",
            time: new Date(m.timestamp),
            sessionId: file,
            project,
            input: Math.max(0, num(t.input) - cached),
            output: num(t.output) + num(t.thoughts),
            cacheRead: cached,
            cacheWrite: 0,
          },
          m.id ? `gemini:${m.id}` : undefined
        );
      }
    }
    return true;
  });


const openCodeMessage = (acc: AiAccumulator, m: any) => {
  if (!m || m.role !== "assistant" || !m.tokens) return;
  acc.add(
    {
      tool: "OpenCode",
      model: m.modelID ?? m.model?.modelID ?? "unknown",
      time: new Date(num(m.time?.created) || m.time?.created),
      sessionId: m.sessionID ?? "opencode",
      project: projectName(m.path?.cwd ?? m.path?.root),
      input: num(m.tokens.input),
      output: num(m.tokens.output) + num(m.tokens.reasoning),
      cacheRead: num(m.tokens.cache?.read),
      cacheWrite: num(m.tokens.cache?.write),
    },
    m.id ? `opencode:${m.id}` : undefined
  );
};

const openSqlite = async (file: string) => {
  try {
    const { DatabaseSync } = await import("node:sqlite");
    return new DatabaseSync(file, { readOnly: true });
  } catch {
    return null;
  }
};

const openCode: Collector = (acc, since) =>
  counted(acc, "OpenCode", async () => {
    const dataHome = process.env.XDG_DATA_HOME ?? path.join(home, ".local", "share");
    const base = path.join(dataHome, "opencode");
    const messageDir = path.join(base, "storage", "message");
    if (!existsSync(base)) return false;
    for (const file of await findFiles(messageDir, (n) => n.endsWith(".json"), since)) {
      openCodeMessage(acc, tryJson(readFileSync(file, "utf8")));
    }
    for (const dbFile of existing([path.join(base, "opencode.db")])) {
      const db = await openSqlite(dbFile);
      if (!db) continue;
      try {
        for (const row of db.prepare("SELECT data FROM message").all() as { data: string }[]) {
          openCodeMessage(acc, tryJson(row.data));
        }
      } catch {
      } finally {
        db.close();
      }
    }
    return true;
  });


const cursor: Collector = async (acc) => {
  const before = acc.count;
  const dbs = existing(
    appDataDirs().map((dir) => path.join(dir, "Cursor", "User", "globalStorage", "state.vscdb"))
  );
  let note: string | undefined;
  for (const file of dbs) {
    const db = await openSqlite(file);
    if (!db) {
      note = "needs Node 22.5 or newer to read Cursor's database";
      continue;
    }
    try {
      const composers = new Map<string, { created: number; model: string; project: string }>();
      const rows = db
        .prepare("SELECT key, value FROM cursorDiskKV WHERE key LIKE 'composerData:%'")
        .all() as { key: string; value: string }[];
      for (const row of rows) {
        const data = tryJson(row.value);
        if (!data) continue;
        composers.set(row.key.slice("composerData:".length), {
          created: num(data.createdAt),
          model: data.modelConfig?.modelName ?? data.latestModel ?? "cursor",
          project: projectName(data.workspaceFolder ?? data.context?.folderSelections?.[0]?.relativePath),
        });
      }
      const bubbles = db
        .prepare("SELECT key, value FROM cursorDiskKV WHERE key LIKE 'bubbleId:%'")
        .iterate() as Iterable<{ key: string; value: string }>;
      for (const row of bubbles) {
        const data = tryJson(row.value);
        if (!data || data.type !== 2) continue;
        const composerId = row.key.split(":")[1];
        const composer = composers.get(composerId);
        const created = data.createdAt ? new Date(data.createdAt) : new Date(composer?.created ?? 0);
        acc.add(
          {
            tool: "Cursor",
            model: data.modelInfo?.modelName ?? composer?.model ?? "cursor",
            time: created,
            sessionId: composerId,
            project: composer?.project ?? "unknown",
            input: num(data.tokenCount?.inputTokens),
            output: num(data.tokenCount?.outputTokens),
            cacheRead: 0,
            cacheWrite: 0,
          },
          `cursor:${row.key}`
        );
      }
    } catch {
      note = "could not read Cursor's database; close Cursor and run again";
    } finally {
      db.close();
    }
  }
  return { tool: "Cursor", events: acc.count - before, found: dbs.length > 0, note };
};


const CLINE_FAMILY: [string, string][] = [
  ["saoudrizwan.claude-dev", "Cline"],
  ["rooveterinaryinc.roo-cline", "Roo Code"],
  ["kilocode.kilo-code", "Kilo Code"],
];
const EDITORS = ["Code", "Code - Insiders", "Cursor", "Windsurf", "VSCodium"];

const clineFamily: Collector = async (acc, since) => {
  const before = acc.count;
  let found = false;
  for (const [extension, tool] of CLINE_FAMILY) {
    const roots = existing(
      appDataDirs().flatMap((dir) =>
        EDITORS.map((editor) => path.join(dir, editor, "User", "globalStorage", extension, "tasks"))
      )
    );
    for (const root of roots) {
      found = true;
      for (const file of await findFiles(root, (n) => n === "ui_messages.json", since)) {
        const taskId = path.basename(path.dirname(file));
        const messages = tryJson<any[]>(readFileSync(file, "utf8"));
        if (!Array.isArray(messages)) continue;
        let model = tool.toLowerCase();
        for (const m of messages) {
          if (m?.say !== "api_req_started" || typeof m.text !== "string") continue;
          const info = tryJson(m.text);
          if (!info) continue;
          model = info.model ?? info.modelId ?? model;
          acc.add(
            {
              tool,
              model,
              time: new Date(m.ts),
              sessionId: taskId,
              project: "unknown",
              input: num(info.tokensIn),
              output: num(info.tokensOut),
              cacheRead: num(info.cacheReads),
              cacheWrite: num(info.cacheWrites),
            },
            `${tool}:${taskId}:${m.ts}`
          );
        }
      }
    }
  }
  return { tool: "Cline / Roo / Kilo", events: acc.count - before, found };
};

export const AI_COLLECTORS: Collector[] = [claudeCode, codex, gemini, openCode, cursor, clineFamily];
