# We Live This Way changes in this fork

Server-side changes kept in `We-Live-This-Way/muse-rakazo-fork`, on the default
branch `muse-v1.0.20`. They are not in upstream `elie222/rakazo`. Building or
upgrading maushaus from this fork's default branch already includes both; do
not re-apply the old local diffs.

## 1. Brevity system prompt

Every bot turn starts with two standing rules:

- **Short-answer rule (Muse's wording, verbatim):**
  "Answer in the shortest complete form. No filler, no apologies, no recaps.
  One or two sentences unless the task genuinely needs more."
- **Tools-as-abilities (verbatim):**
  "Your tools are your own abilities. Use them directly, the way you would use
  your own hands. Do not say you cannot do something when a tool does it, and
  do not announce that you are calling a tool. Just do the work."

Related computer, tool, history, and reply guidance was shortened to match.
The fallback system prompt uses the same two lines. One `update_bot` sentence
was adapted so the fork's newer settings (voice, replyMode, team chat,
memoryScope, disableTools, `bot_id`, `set_child_instructions`,
`set_child_bot_model`) stay documented.

Files:

- `packages/adapters/src/runtime/runtime.prompt.ts`
- `packages/adapters/src/runs/assembly/run-instructions.prompt.ts`
- `packages/adapters/src/runs/assembly/run-replies.prompt.ts`
- `packages/adapters/src/tasks/task-catalog.prompt.ts`

## 2. Mistral DeepSeek V4.1 Flash vision override

This override is in this fork at commit
[`83db192`](https://github.com/We-Live-This-Way/muse-rakazo-fork/commit/83db1920c3d66ec20361e867d346b5265fc81b35)
on the `muse-v1.0.20` branch. The earlier standalone patch repo,
[`muse-rakazo-vision-patch`](https://github.com/We-Live-This-Way/muse-rakazo-vision-patch),
is archived; use this fork instead of re-applying that patch.

`pi-ai`'s bundled Mistral catalog listed `deepseek-v4-1-flash-1017` as
text-only. Rakazo then rejected image sends with "This model cannot read
images." even though Mistral's docs (and the OpenRouter catalog entry) allow
image input. `applyPiModelCompatibility` now marks that one model as
`input: ["text", "image"]`. Other Mistral models are unchanged. If the catalog
already lists the model as image-capable, the override is harmless. If the
model or provider is missing, the server logs a warning and continues.

Files:

- `packages/adapters/src/runtime/pi/models/pi-model-compat.ts`
- `packages/adapters/src/runtime/pi/models/pi-model-compat.test.ts`

This is the same override that lived as uncommitted local edits on maushaus
(`/home/court/rakazo-src`). After an upgrade from this fork, those dirty files
are no longer required.

## How maushaus upgrades from this fork without losing these changes

Maushaus runs Compose from `/home/court/rakazo/docker-compose.images.yml` with
a locally built `rakazo/app:<tag>` image (not a pulled upstream tag).
Auto-updates are pinned (`pull_policy: missing` on the app image, and
`RAKAZO_AUTO_UPDATE_INTERVAL_HOURS=0`). Leave those pins in place.

This is a large jump from the current maushaus source (`ce9b109` plus local
patches) to this fork. Expect database migrations. Do not do this casually
during a live chat-heavy period. Do not touch the running stack until you are
ready, and never `docker compose down -v` or wipe volumes.

1. Take a fresh backup the same way as `/home/court/rakazo-backups/20261129-1359-brevity/`
   (database dump, compose file, `.env` copy kept private, bot inventory, and
   current image tag). Confirm row counts.
2. Check out this repository at the default branch (or the merge commit that
   added these changes):

   ```bash
   git clone https://github.com/We-Live-This-Way/muse-rakazo-fork.git /home/court/rakazo-src-fork
   cd /home/court/rakazo-src-fork
   git checkout muse-v1.0.20
   git pull --ff-only
   ```

   Confirm the two changes are present (`SHORT_ANSWER_RULE` in
   `packages/adapters/src/runtime/runtime.prompt.ts`, and the
   `deepseek-v4-1-flash-1017` override in
   `packages/adapters/src/runtime/pi/models/pi-model-compat.ts`). Do **not**
   copy or re-apply `/home/court/rakazo-src`'s dirty `pi-model-compat` files or
   the old brevity patch.
3. Build a new local app image from that checkout, tagged uniquely
   (for example `rakazo/app:fork-<shortsha>`), using the same local Docker
   build you used for `rakazo/app:brevity-20261129b`. Do not retag over the
   live tag until you have a rollback image.
4. In `/home/court/rakazo/.env`, keep `RAKAZO_IMAGE=rakazo/app` and set
   `RAKAZO_IMAGE_TAG` to the new tag. Keep `RAKAZO_AUTO_UPDATE_INTERVAL_HOURS=0`.
   Keep `pull_policy: missing` in `docker-compose.images.yml`. Review
   `docs/self-host-upgrading.md` for migrations (including
   `POSTGRES_APP_PASSWORD` if this fork's compose expects it). The live
   maushaus database is Postgres 16; this fork's images compose file also
   stays on Postgres 16 — do not run the Postgres 18 upgrade script unless
   you deliberately plan that migration.
5. Roll the app containers without rebuilding or tearing down volumes:

   ```bash
   cd /home/court/rakazo
   docker compose -f docker-compose.images.yml up -d --no-deps --no-build migrate
   # wait until migrate exits 0, then:
   docker compose -f docker-compose.images.yml up -d --no-deps --no-build \
     supervisor api worker web
   ```

6. Confirm bots still see images on `deepseek-v4-1-flash-1017`, answers stay
   short, and auto-update is still off. If you need to roll back, set
   `RAKAZO_IMAGE_TAG` back to the previous tag (for example
   `brevity-20261129b`) and repeat the same `up -d --no-deps --no-build` of
   supervisor, api, worker, and web. Restore the database dump only if a
   migration has already written data you cannot leave in place.

Do not change cloudflared, do not reboot, and do not recreate the computer
containers unless that is a separate, planned step.

## 3. Agent wake from a chat hub

`POST /api/v1/bots/:botId/wake` wakes the bot itself when someone mentions it
in a chat hub. The prompt carries who mentioned it, in which room, and what
they said, and it uses the bot's webhook key. You turn it on per bot with
**Agent wake from a chat hub** in the bot's settings (off by default). The
reply comes back in the response, from a status `GET`, or through a signed
callback. See [agent-wake.md](agent-wake.md).

Files:

- `apps/api/src/webhooks/agent-wake.ts`, `agent-wake.prompt.ts` (+ tests)
- `packages/db/prisma/migrations/20261231190000_bot_agent_wake`
- `packages/contracts/src/bots/bot.ts`, `packages/db/src/bots/bot-repository.ts`,
  `apps/api/src/routes/bots.ts`, `apps/api/src/app.ts`
- `apps/web/src/pages/shell/bots/bot-panel.tsx`
