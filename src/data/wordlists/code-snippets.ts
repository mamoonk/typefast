export const CODE_SNIPPETS = {
  ts: `const sum = (a: number, b: number) => a + b;\nfunction greet(name: string) {\n  return \`Hello, \${name}\`;\n}`,
  py: `def greet(name: str) -> str:\n    return f"Hello, {name}"\n\nitems = [n * 2 for n in range(3)]`,
  json: `{\n  "name": "keyflow",\n  "version": "1.0.0",\n  "private": true\n}`,
  bash: `#!/usr/bin/env bash\nset -euo pipefail\necho "hello world"`
} as const
