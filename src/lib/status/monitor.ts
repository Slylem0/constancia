const runsURL = 'https://api.github.com/repos/Slylem0/constancia/actions/workflows/keep-alive.yml/runs?event=schedule&per_page=7'

function timestamp(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?(Z|[+-]\d\d:\d\d)$/.test(value)
    && Number.isFinite(Date.parse(value))
}

type Run = { date: string; result: 'success' | 'failure' | 'unknown' }

function history(data: unknown): Run[] | null {
  if (!data || typeof data !== 'object' || !('workflow_runs' in data) || !Array.isArray(data.workflow_runs)) return null
  const runs: Run[] = []
  for (const run of data.workflow_runs.slice(0, 7)) {
    if (!timestamp(run?.created_at)) return null
    const result = run.conclusion
    runs.push({ date: run.created_at, result: result === 'success' || result === 'failure' ? result : 'unknown' })
  }
  return runs
}

export function monitor(request: typeof fetch, url?: string, key?: string) {
  async function json(endpoint: string, init?: RequestInit): Promise<unknown> {
    try {
      const response = await request(endpoint, {
        ...init, cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(4000),
      })
      if (response.ok) return await response.json()
    } catch { /* A timeout, offline backend or invalid JSON is an unknown result. */ }
    return null
  }

  async function check() {
    const checked = new Date().toISOString()
    const [heartbeat, actions] = await Promise.all([
      url && key ? json(url.replace(/\/$/, '') + '/rest/rpc/heartbeat', {
        method: 'POST', headers: { apikey: key, 'Content-Type': 'application/json' }, body: '{}',
      }) : null,
      json(runsURL),
    ])
    return { checked, answered: timestamp(heartbeat), runs: history(actions) }
  }

  // Share the promise itself across simultaneous visitors, including failed checks.
  let pending: ReturnType<typeof check> | undefined
  let expires = 0
  return () => {
    if (!pending || Date.now() >= expires) {
      expires = Date.now() + 300_000
      pending = check()
    }
    return pending
  }
}
