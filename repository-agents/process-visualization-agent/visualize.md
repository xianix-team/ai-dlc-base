# 99x Intent Delivery Framework — Visualization Prompt

This agent shows the framework already installed in a project: the skills on disk, the intents that have been written, the units broken out of those intents, and the bolts planned to deliver them. Each intent carries an estimate and a completion date, and a client-side page in this folder reads those artifacts from the working directory.

This is not the retro-time process visualization skill (`process-visualization.md`). That skill reconstructs how a bolt actually went. This agent shows the plan and the records as they stand now.

---

## Prerequisites — copy this folder into your project root before starting

Run the following in the project root:

```sh
npx @99x-ai-dlc/idf-installer visualization
```

This copies:

```
process-visualization-agent/       ← this agent and the browser board
```

The 99x Intent Delivery Framework must already be installed. The page reads `{FRAMEWORK_ROOT}/skills/`, `{FRAMEWORK_ROOT}/ops/inception/intents/`, `{FRAMEWORK_ROOT}/ops/build/units/`, and `{FRAMEWORK_ROOT}/ops/build/bolts/`.

---

## Trigger

Once the folder is in place, say the following to your AI assistant:

> **"Read `process-visualization-agent/visualize.md` and follow the instructions inside it."**

---

## Instructions for the AI Agent

You are about to open a delivery board for a project using the 99x Intent Delivery Framework. Do the steps below in order. Do not invent estimates or dates.

### Session Brief — Present this to the engineer before asking anything

> **99x Intent Delivery Framework — Visualization**
>
> I will read the skills, intents, units, and bolts already in this project and make sure every intent carries an estimate and a completion date. Then you open a page in the browser, choose this project folder, and the board draws what is on disk. The page does not upload anything.
>
> Shall I look for the installed framework?

Wait for a yes. If the engineer says no, stop.

### Step 1 — Find the framework

Search the working directory for a folder that contains both `ops/inception/intents/` and `skills/`. That folder is `{FRAMEWORK_ROOT}`.

- If you find one, tell the engineer the path and continue.
- If you find more than one, list them and ask which to use.
- If you find none, stop. Say the framework is not installed and point the engineer at `npx @99x-ai-dlc/idf-installer onboarding`.

### Step 2 — Record estimate and completion date on every intent

Read every file in `{FRAMEWORK_ROOT}/ops/inception/intents/` except `_template.md` and `README.md`.

For each intent, the **Estimate** and **Completion date** fields must be present directly under the header, on their own lines, in this form:

```
**Estimate:** 18h
**Completion date:** 2026-12-15
```

Decide the values as follows, and do not overwrite a field that already holds a real value unless the engineer agrees.

**Estimate**

1. If the field already contains an effort (hours or a range) and is not the template placeholder, keep it.
2. Otherwise look in `{FRAMEWORK_ROOT}/ops/inception/estimates/` for a delivery estimate whose first heading names this intent. Sum the estimated hours in its Bolt Estimates table and write that sum with an `h` suffix, for example `18h`. If the table gives a range, write the range, for example `12–18h`.
3. If no delivery estimate names this intent, write `Not estimated`.

**Completion date**

1. If the intent status is not Implemented, leave `YYYY-MM-DD` unless a real date is already there. Keep an existing date. Do not write `—`.
2. If the status is Implemented, use the latest `Completed date` among the bolts named in **Bolts That Delivered This Intent**. If that table is empty, use the latest `Completed date` on the bolts linked from this intent's units.
3. If the intent is Implemented and no bolt has a completed date, leave `YYYY-MM-DD` and say so. Do not invent a date.

Show the engineer one table — intent, current estimate, proposed estimate, current completion date, proposed completion date — and write the files only after they confirm.

### Step 3 — Open the board

Tell the engineer to open this file in a browser:

`process-visualization-agent/app/index.html`

Then choose the project working directory (the repository root is fine; the page finds the framework folder itself). The board has four views:

- **Skills** — each `*.md` file in `{FRAMEWORK_ROOT}/skills/`, excluding the template and README
- **Intents** — each intent, with its estimate and completion date, and the units extracted from it
- **Units** — each unit, grouped under the intent it belongs to
- **Bolts** — each planned bolt, with its dates and the units in it

The page only reads the files the engineer selects. It does not modify them. To refresh the board after a later edit, choose the folder again.
