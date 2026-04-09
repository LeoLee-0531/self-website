# Agent Rules

## Git Commit Convention

Use **Gitmoji + Conventional Commits** for all commit messages.

### Format

```
<emoji> <type>(<scope>): <subject>

<body>

<footer>
```

### Structure

| Part | Description |
|------|-------------|
| `emoji` | Gitmoji representing the change (e.g. ✨ 🐛 🎨) |
| `type` | Conventional commit type (e.g. `feat`, `fix`, `style`) |
| `scope` | Area of the codebase affected (e.g. `hero`, `layout`, `auth`) |
| `subject` | Short summary in imperative mood, no period at end |
| `body` | Optional. Explain *what* and *why*, not *how*. Blank line before. |
| `footer` | Optional. Reference issues, breaking changes. Blank line before. |

### Common Gitmoji + Type Pairs

| Emoji | Type | Use when |
|-------|------|----------|
| ✨ | `feat` | Introducing a new feature |
| 🐛 | `fix` | Fixing a bug |
| 🎨 | `style` | UI/visual changes, formatting |
| ♻️ | `refactor` | Refactoring code without feature/fix |
| 📝 | `docs` | Documentation changes |
| 🔧 | `chore` | Config, tooling, build changes |
| ⚡️ | `perf` | Performance improvements |
| 🧪 | `test` | Adding or updating tests |
| 🗑️ | `remove` | Removing code or files |
| 🚀 | `deploy` | Deployment related changes |

### Rules

- Never include `Co-Authored-By` or any AI attribution in commit messages.

### Examples

```
✨ feat(hero): add floating icon animations

Added CSS keyframe animations to the three floating icons
around the avatar to bring the hero section to life.

Closes #12
```

```
🐛 fix(avatar): constrain image size within avatar-col

The SVG was rendering at its natural size and breaking
the horizontal flex layout on smaller screens.
```

```
🎨 style(hero): switch hero title font to Outfit Black

Replaced Borel with Outfit (weight 900) to match the
Figma design spec.
```
