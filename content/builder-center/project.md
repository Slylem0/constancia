# Title

Constancia — A shared record of cash payments for informal work

## Description (321 characters)

A payer corrects USD 100 to USD 90. Neither amount counts until the worker agrees. Constancia runs on AWS Amplify Gen 3. Postgres binds each confirmation to the version each person saw, and row-level security (RLS) limits who can read each payment. Try both sides without an account at https://constancia.amplify.app/demo

## Body

Emily Carter is a caregiver in Colombia. When she applies for an apartment, the rental agency asks for pay slips. The families she works for pay her in cash. How can she show which payments those families agree she received?

In the guided demo, you play Emily and one of her clients, Margaret Collins. Record USD 100 for December 5 on Emily’s phone. Switch to Margaret’s phone and choose **Try a correction**. She remembers paying USD 90.

Check Emily’s December total before you accept the correction. The payment contributes nothing. Margaret has confirmed her figure, but Emily hasn’t seen it yet. Once Emily agrees, December gains exactly USD 90. The original entry stays in the history.

What if Emily still has the first amount open? Try it on two phones at https://constancia.amplify.app/live. Margaret changes USD 45 to USD 50 on one phone. Emily tries to confirm her old copy on the other. Postgres refuses it, so her tap can’t approve a figure she never saw.

A landlord can ask for a period, and Emily decides what to share. Emily can share a dated summary of confirmed payments with a rental reviewer. The reviewer scans a QR code to open the certificate without an account. Emily can revoke the link before it expires. For digital payments, Emily can include the last 4 characters of each transaction reference so the reviewer can ask Emily to show the matching movement in her app or statement. The certificate shows what two accounts agreed on. It cannot establish that cash changed hands.

You can also check a sample certificate without a connection at https://constancia.amplify.app/check. Only samples are signed today.

The demo uses fictional people and saves nothing. We have yet to test whether rental agencies will accept this record.

- App <APP_URL>
- Repository <REPO_URL>
- Guided demo <DEMO_URL>
- Article <ARTICLE_URL>
- Video <VIDEO_URL>

## Category

Social Good

## Tag

#social-good
