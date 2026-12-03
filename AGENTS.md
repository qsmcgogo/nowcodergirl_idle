# UI conventions

- Use `DialogUi.alert(message, options)` and `await DialogUi.confirm(message, options)` for notification and confirmation dialogs. Do not use browser-native `alert`, `confirm`, or `prompt`.
- Keep dialog copy short, identify destructive actions clearly, and execute confirmed actions only after the awaited result is true.
- Only show unlocked content. Favor compact controls and optional tooltips over explanatory paragraphs.
- Leave browser visual and interaction verification to the user unless explicitly requested; run appropriate lightweight code checks.
