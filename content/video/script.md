# Constancia · Voiceover and subtitles (cut 4, 2:45)

Each row starts at the indicated time. Read the Voice column. Silent rows are holds for clicks or
reading. The last voice line ends by 02:38 and the closing card holds to 02:45.

| Start | Scene | Voice |
| --- | --- | --- |
| 00:00 | Problem | Emily Carter cares for Margaret Collins three days a week, and she is paid in cash. |
| 00:06 | Problem | Her landlord asks for pay slips. She has none. |
| 00:11 | Problem | Constancia keeps a payment history that both people confirm. |
| 00:16 | Hero rule | One rule: if anyone changes the amount, both confirm again. Until then, it doesn't count. |
| 00:24 | Demo | In the public demo you play both people. The names are made up and nothing is saved. |
| 00:31 | Demo | As Emily, save a cash payment of $100 for December 5, and ask Margaret to confirm. |
| 00:39 | Doesn't match | On Margaret's phone: she paid $90, not $100. She chooses "Try a correction". |
| 00:47 | Doesn't match | Her amount becomes version 2 and counts as her confirmation. Version 1 stops counting. |
| 00:55 | Pending zero | Back on Emily's phone, December has no confirmed payment. Version 2 is waiting for her. |
| 01:03 | Counted once | Emily confirms. December now counts one payment of $90, once. |
| 01:09 | Two phones | Now on two phones. Margaret changes $45 to $50. Emily tries the old amount. Postgres refuses it. |
| 01:19 | Request | A landlord asks. Emily chooses what to share. This sample covers June to November. |
| 01:26 | Verifier | The public certificate shows twenty confirmed payments, two million Colombian pesos, valid until March. December is outside this period. |
| 01:35 | Offline check | Now offline. Change the sample's total, and its signature stops matching. Only samples are signed today. |
| 01:43 | Letter | Emily can draft a reference letter. Amazon Bedrock writes the words, and code inserts every number. |
| 01:51 | Letter | When the model is off, as in this demo, a standard text takes over. |
| 01:57 | Architecture | I made Constancia for the AWS Amplify your Ideas Competition. |
| 02:02 | Architecture | It runs on Amplify Gen 3. One deploy ships the app and its Postgres migrations. |
| 02:09 | Architecture | Row-level security limits what each account sees, and every write goes through a database function. |
| 02:17 | Limits | Two people could agree on a false payment. Constancia cannot verify identity or a bank transfer. |
| 02:25 | Limits | No real caregiver or landlord has tried it yet. That pilot comes next. |
| 02:31 | Close | Constancia shows the amount both people confirmed, version by version. |
| 02:38 | Close | *(hold on the closing card with the URL, 7 s)* |

Spoken words: 308 (voice column, excluding the italic holds).

## Publishing requirements (official rules, checked 2026-12-21)

- Say the competition line at 01:57 aloud. The rules require a verbal mention.
- Start the video description with `#AWSAmplifyCompetition`, then the live URL, the repository URL and
  one line saying the demo uses made-up data.
- Make it public on YouTube, Vimeo, Facebook Video or Youku, under three minutes (this cut is 2:45).
- Use no music or logo without permission. Burn in the subtitles from the Voice column.
