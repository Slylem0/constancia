import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'

it('AC-18 verifies the deployment scope and two subscribed budget thresholds without AWS calls', () => {
  const directory = mkdtempSync(join(tmpdir(), 'letter-config-'))
  try {
    const aws = join(directory, 'aws')
    writeFileSync(aws, `#!/usr/bin/env node
const [service, operation] = process.argv.slice(2)
const arn = 'arn:aws:bedrock:us-east-1::foundation-model/amazon.nova-lite-v1:0'
const SourceIntegrationArn = 'arn:aws:amplifygen3:us-east-2:123456789012:integration-configuration/letter'
const deployment = { Status: 'SUCCEEDED', EnvironmentVariables: [
  { Key: 'BEDROCK_MODEL_ID', Value: 'amazon.nova-lite-v1:0', SourceIntegrationArn, Scope: 'ALL' },
  { Key: 'BEDROCK_REGION', Value: 'us-east-1', SourceIntegrationArn, Scope: 'ALL' },
], SessionPolicy: JSON.stringify({ Statement: [{ Effect: 'Allow', Action: 'bedrock:InvokeModel*',
  Resource: process.env.WIDE_POLICY === 'true' ? '*' : arn }] }) }
const alerts = (process.env.MISSING_ALERT === 'true' ? [1] : [1, 5]).map(Threshold => ({
  NotificationType: 'ACTUAL', ComparisonOperator: 'GREATER_THAN', Threshold, ThresholdType: 'ABSOLUTE_VALUE',
}))
if (service === 'amplifygen3') console.log(JSON.stringify(deployment))
else if (service === 'sts') console.log(JSON.stringify({ Account: '123456789012' }))
else if (operation === 'describe-budgets') console.log(JSON.stringify({ Budgets: [{
  BudgetType: 'COST', TimeUnit: 'MONTHLY', BudgetLimit: { Unit: 'USD', Amount: '5' }, BudgetName: 'constancia',
}] }))
else if (operation === 'describe-notifications-for-budget') console.log(JSON.stringify({ Notifications: alerts }))
else if (operation === 'describe-subscribers-for-notification') console.log(JSON.stringify({ Subscribers: [{}] }))
else process.exit(1)
`, { mode: 0o700 })
    const run = (fixture: Record<string, string> = {}) => spawnSync(process.execPath, ['scripts/check-ai-config'],
      { encoding: 'utf8', env: { ...process.env, AWS_CLI: aws, ...fixture } })
    expect(run().status).toBe(0)
    const broad = run({ WIDE_POLICY: 'true' })
    expect(broad.status).toBe(1)
    expect(broad.stderr).toContain('only on the pinned model ARN')
    const missing = run({ MISSING_ALERT: 'true' })
    expect(missing.status).toBe(1)
    expect(missing.stderr).toContain('alerts at USD 1 and USD 5')
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
})
