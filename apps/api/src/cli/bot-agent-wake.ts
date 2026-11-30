// Operator-only: `docker compose exec api node dist/cli/bot-agent-wake.js <bot-id> on|off|status`.
// `on` turns agent wake on for the bot and prints its webhook key as JSON (issuing one when it has none;
// an existing key is read back, never rotated, so webhook routines using it keep working). Pipe the
// output straight into the hub's key file; don't leave it in a terminal.
import {
  contentKeyProviderFromEnv,
  createSecretStore,
  storeBotWebhookKey,
  unwrapEnvFromKeyManager,
  withSecretPersistence,
} from "@rakazo/adapters";
import {
  createDb,
  installAuditEventStore,
  installSecurityEventStore,
  recordSecurityEvent,
  runAsSystem,
} from "@rakazo/db";
import { loadEnv } from "../env.js";

const [botId, action, ...extra] = process.argv.slice(2);
if (
  !botId ||
  !/^[A-Za-z0-9_-]{1,128}$/.test(botId) ||
  extra.length ||
  !["on", "off", "status"].includes(action ?? "")
) {
  process.stderr.write("Usage: bot-agent-wake.js <bot-id> on|off|status\n");
  process.exit(2);
}

await unwrapEnvFromKeyManager();
const env = loadEnv();
const db = createDb(env.databaseUrl, { keyProvider: contentKeyProviderFromEnv() });
const secrets = createSecretStore(env.encryptionKey, process.env);
await secrets.start();
const prisma = withSecretPersistence(db.prisma, secrets);
installSecurityEventStore(prisma);
installAuditEventStore(prisma);
try {
  const out = await runAsSystem("operator: bot agent wake", async () => {
    const bot = await prisma.bot.findUnique({
      where: { id: botId },
      select: {
        id: true,
        name: true,
        spaceId: true,
        userId: true,
        archivedAt: true,
        agentWakeEnabled: true,
        webhookSecretId: true,
      },
    });
    if (!bot) throw new Error("No bot has that id");
    if (bot.archivedAt) throw new Error("That bot is archived");
    const path = `/api/v1/bots/${bot.id}/wake`;
    if (action === "status") {
      return {
        botId: bot.id,
        name: bot.name,
        agentWakeEnabled: bot.agentWakeEnabled,
        webhookConfigured: Boolean(bot.webhookSecretId),
        path,
      };
    }
    if (action === "off") {
      await prisma.bot.update({ where: { id: bot.id }, data: { agentWakeEnabled: false } });
      return { botId: bot.id, name: bot.name, agentWakeEnabled: false, path };
    }
    const signal = new AbortController().signal;
    let key = await storeBotWebhookKey(
      { prisma, secretStore: secrets },
      bot,
      {
        operationId: "operator.bot.agentWake",
        traceId: "operator.bot.agentWake",
        spaceId: bot.spaceId,
        userId: bot.userId,
        signal,
      },
      { replace: false },
    );
    const created = Boolean(key);
    if (!key) {
      const current = await prisma.bot.findUnique({
        where: { id: bot.id },
        select: { webhookSecretId: true },
      });
      const stored = current?.webhookSecretId
        ? await prisma.secret.findFirst({
            where: { id: current.webhookSecretId, kind: "webhook" },
            select: { id: true, ciphertext: true },
          })
        : null;
      if (!stored) throw new Error("Couldn't read the bot's webhook key");
      key = await secrets.load(stored.ciphertext, stored.id);
    }
    await prisma.bot.update({ where: { id: bot.id }, data: { agentWakeEnabled: true } });
    await recordSecurityEvent({
      type: created ? "credential.changed" : "credential.revealed",
      userId: bot.userId,
      spaceId: bot.spaceId,
      metadata: {
        procedure: "operator.bot.agentWake",
        kind: "webhook",
        botId: bot.id,
        by: "operator",
      },
    });
    return { botId: bot.id, name: bot.name, agentWakeEnabled: true, created, path, key };
  });
  process.stdout.write(`${JSON.stringify(out)}\n`);
} catch (error) {
  process.stderr.write(`${(error as Error).message}\n`);
  process.exitCode = 1;
} finally {
  await secrets.close();
  await db.prisma.$disconnect();
  await db.pool.end();
}
