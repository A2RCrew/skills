# A2RCrew Skills

Agent skills for [Claude Code](https://claude.com/claude-code) by the A2R team,
packaged as a Claude Code plugin marketplace where **each skill is its own
independently installable plugin**.

## Repository architecture: public repo + private mirror

This marketplace lives in **two repositories** that must stay in sync:

| Repo | Visibility | Purpose |
|---|---|---|
| [`A2RCrew/skills`](https://github.com/A2RCrew/skills) | Public | Source of truth. All development, PRs, and reviews happen here. |
| [`A2RCrew/a2r`](https://github.com/A2RCrew/a2r) | Private | Consumed by the claude.ai organization marketplace sync (Cowork / web). claude.ai only syncs marketplaces from **private or internal** repos. It holds everything in `A2RCrew/skills` plus internal-only skills. |

> ⚠️ **Only internal-only skills are committed directly to `A2RCrew/a2r`.**
> Every public skill is developed in `A2RCrew/skills` and reaches the mirror by
> merge. Never force-push to `private`: it would delete the internal skills.

### One-time setup per teammate

Clone the public repo and add the private mirror as a second remote:

```bash
git clone git@github.com:A2RCrew/skills.git
cd skills
git remote add private git@github.com:A2RCrew/a2r.git
```

### Publishing workflow (ALWAYS follow this)

1. Create a branch off `main`, make your changes, open a PR against
   `A2RCrew/skills`, and merge it.
2. **Merge `main` into the private mirror** and push it:

```bash
git fetch --multiple origin private
git checkout -B mirror private/main
git merge origin/main          # on conflicts, keep the public version of public paths
git push private mirror:main   # ← keeps the claude.ai marketplace up to date
git checkout main && git branch -D mirror
```

A plain `git push private main` is rejected, because the mirror carries
internal-only commits. The claude.ai organization marketplace has auto-sync
enabled on `A2RCrew/a2r`, so members receive the update as soon as `private`
is pushed. If you skip this step, the web marketplace serves stale plugins even
though GitHub shows your change as merged.

## Install

### Via claude.ai organization settings (Cowork / web)

Admins: **Ajustes de la organización → Plugins → Añadir plugins →
Sincronizar desde GitHub**, then:

1. Select `https://github.com/A2RCrew/a2r` (the **private mirror** — the
   public repo will be rejected).
2. Leave **Sincronizar automáticamente** enabled.
3. Set **Acceso predeterminado** to "Disponible para instalar" so members can
   install the plugins.

If the repo doesn't appear in the dropdown, grant the Claude GitHub App access
to `A2RCrew/a2r` (GitHub → Organization Settings → GitHub Apps → Claude →
Repository access).

### Via Claude Code plugin system (CLI)

```
/plugin marketplace add A2RCrew/skills
/plugin install <skill-name>@a2r
```

Each skill is its own plugin, so install only the ones you need — for example:

```
/plugin install a2r-brand-voice@a2r
/plugin install senior-code-reviewer@a2r
```

### Via npx skills CLI

```bash
npx skills add A2RCrew/skills
```

Install a specific skill:

```bash
npx skills add A2RCrew/skills --skill my-skill -a claude-code -y
```

Install globally (available in all projects):

```bash
npx skills add A2RCrew/skills -g
```

### List available skills

```bash
npx skills add A2RCrew/skills --list
```

## Marketplace configuration

The marketplace is defined by `.claude-plugin/marketplace.json` at the repo
root:

```json
{
  "name": "a2r",
  "owner": { "name": "A2RCrew", "email": "nacho@a2r.com" },
  "metadata": {
    "description": "A2R team agent skills for Claude Code and Cowork",
    "version": "1.0.0"
  },
  "plugins": [ ...one entry per skill... ]
}
```

| Field | Purpose |
|---|---|
| `name` | Marketplace identifier (kebab-case). Public-facing: users install with `/plugin install <skill>@a2r`. |
| `owner` | Required. `name` plus optional `email`. |
| `metadata` | Optional description/version for the marketplace itself. |
| `plugins` | One entry per plugin (see below). |

Each entry in `plugins`:

```json
{
  "name": "my-new-skill",
  "source": "./skills/my-new-skill",
  "description": "Short summary of what the skill does.",
  "category": "development",
  "tags": ["a2r"]
}
```

- `name` — must match the skill directory and the `name` in its `plugin.json`
  and SKILL.md frontmatter.
- `source` — relative path to the plugin root inside this repo.
- `category` / `tags` — optional, used for browsing/filtering.

Validate any change before pushing:

```bash
claude plugin validate .                      # marketplace manifest
claude plugin validate skills/<skill-name>/   # a single plugin
```

## Add a new plugin (skill) to the marketplace

1. Copy the template:

```bash
mkdir -p skills/my-new-skill
cp template/SKILL.md.template skills/my-new-skill/SKILL.md
```

2. Edit `skills/my-new-skill/SKILL.md`:
   - Set `name` to match the directory name (`my-new-skill`)
   - Write a clear `description`
   - Replace all placeholder sections

3. Add a plugin manifest at `skills/my-new-skill/.claude-plugin/plugin.json`:

```json
{
  "name": "my-new-skill",
  "description": "Short summary of what the skill does.",
  "version": "1.0.0",
  "author": { "name": "A2RCrew" }
}
```

4. Register it as a plugin in `.claude-plugin/marketplace.json` by adding an
   entry to the `plugins` array:

```json
{
  "name": "my-new-skill",
  "source": "./skills/my-new-skill",
  "description": "Short summary of what the skill does."
}
```

5. Validate:

```bash
claude plugin validate . && claude plugin validate skills/my-new-skill/
```

6. Open a PR against `A2RCrew/skills`, merge it, and then **sync the private
   mirror** by merging `main` into it, as in
   [Publishing workflow](#publishing-workflow-always-follow-this).

## Skill structure

Each skill lives in its own directory under `skills/` and is also its own plugin:

```
skills/
└── my-skill/
    ├── SKILL.md                     # Required — frontmatter + instructions
    ├── .claude-plugin/
    │   └── plugin.json              # Required — plugin manifest
    ├── scripts/                     # Optional — helper scripts
    ├── references/                  # Optional — additional docs
    └── assets/                      # Optional — templates, data files
```

### Namespaced bundles (multi-skill plugins)

One plugin per skill is the default. The exception is a family of skills that
share a namespace in their invocation: Claude Code derives the slash command
from the plugin name, so a skill `<skill>` inside plugin `<plugin>` is invoked
as `/<plugin>:<skill>`. Skill names cannot contain a colon, so the namespace has
to come from the plugin name.

The `a2r` plugin is the current bundle — the A2R Linear methodology skills,
invoked as `/a2r:create-issue`, `/a2r:my-issues`, … Its skills live one level
deeper, under a nested `skills/` folder:

```
skills/
└── a2r/
    ├── .claude-plugin/
    │   └── plugin.json              # name: "a2r"
    └── skills/
        └── create-issue/
            ├── SKILL.md             # name: create-issue → /a2r:create-issue
            └── references/
```

Use a bundle only when the skills form one installable family with a shared
prefix — installing the plugin installs all of them.

### SKILL.md format

```yaml
---
name: my-skill
description: >
  What this skill does and when Claude should use it.
---

# My Skill

Instructions for Claude...
```

#### Required fields

| Field | Description |
|---|---|
| `name` | Lowercase, hyphens, numbers. Max 64 chars. Must match directory name. |
| `description` | What the skill does and when to use it. Max 1024 chars. |

#### Optional fields

| Field | Description |
|---|---|
| `argument-hint` | Autocomplete hint (e.g., `[filename]`) |
| `user-invocable` | Show in `/` menu (default: `true`) |
| `disable-model-invocation` | Prevent auto-loading (default: `false`) |
| `allowed-tools` | Space-separated list of pre-approved tools |
| `model` | Model override when skill is active |
| `context` | Set to `fork` to run in a subagent |
| `agent` | Subagent type when `context: fork` |

## Naming rules

- Lowercase letters, numbers, and hyphens only
- No spaces, underscores, or uppercase
- Must not start or end with a hyphen
- No consecutive hyphens (`--`)
- Directory name must match the `name` field

## Resources

- [Agent Skills specification](https://agentskills.io/specification)
- [Claude Code skills docs](https://code.claude.com/docs/en/skills)
- [Plugin marketplaces](https://code.claude.com/docs/en/plugin-marketplaces)
- [skills.sh](https://skills.sh)
