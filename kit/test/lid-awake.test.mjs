import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'

test('keep-awake markers survive a locale change but not a stopped process', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'td-awake-'))
  try {
    const bin = path.join(dir, 'bin')
    const state = path.join(dir, 'state')
    fs.mkdirSync(bin)
    fs.mkdirSync(state)
    fs.writeFileSync(path.join(bin, 'ps'), '#!/bin/sh\n[ "$2" = "lstart=" ] || exit 1\n[ "$4" = "$LIVE_PID" ] || exit 0\nif [ "$LC_ALL" = de_DE.UTF-8 ]; then echo "Mi. 16 Dez. 17:51:34 2026"; else echo "Wed Dec 16 17:51:34 2026"; fi\n', { mode: 0o755 })
    fs.writeFileSync(path.join(bin, 'pmset'), '#!/bin/sh\necho "SleepDisabled 1"\n', { mode: 0o755 })
    fs.writeFileSync(path.join(bin, 'sudo'), '#!/bin/sh\nexit 0\n', { mode: 0o755 })
    const source = fs.readFileSync(new URL('../hooks/lid-awake.sh', import.meta.url), 'utf8')
    const functions = source.split('\nmode="${1:-}"')[0]
    assert.notEqual(functions, source)
    const isolated = functions.replace('STATE_DIR="$HOME/.claude/awake"', 'STATE_DIR="$STATE_DIR_OVERRIDE"')
    assert.notEqual(isolated, functions)
    const script = path.join(dir, 'lid-awake.sh')
    fs.writeFileSync(script, isolated + '\ncase "$1" in\n  write) echo "$LIVE_PID $(started "$LIVE_PID")" >"$STATE_DIR/live.busy" ;;\n  recompute) recompute ;;\nesac\n')
    const env = { ...process.env, PATH: `${bin}:${process.env.PATH}`, STATE_DIR_OVERRIDE: state, LIVE_PID: String(process.pid) }
    execFileSync('/bin/bash', [script, 'write'], { env: { ...env, LC_ALL: 'de_DE.UTF-8' } })
    fs.writeFileSync(path.join(state, 'stopped.busy'), '999999 Wed Dec 16 17:51:34 2026\n')
    execFileSync('/bin/bash', [script, 'recompute'], { env: { ...env, LC_ALL: 'C' } })
    assert.equal(fs.existsSync(path.join(state, 'live.busy')), true)
    assert.equal(fs.existsSync(path.join(state, 'stopped.busy')), false)
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
