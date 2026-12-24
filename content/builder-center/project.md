# Title

Constancia — A shared record of cash payments for informal work

## Description (321 characters)

A payer corrects 100,000 to 90,000. Neither amount counts until the worker agrees. Constancia runs on AWS Amplify Gen 3. Postgres binds each confirmation to the version each person saw, and row-level security (RLS) limits who can read each payment. Try both sides without an account at https://constancia.amplify.app/demo

## Body

Marisol is a caregiver in Colombia. When she applies for an apartment, the rental agency asks for pay slips. The families she works for pay her in cash. How can she show which payments those families agree she received?

In the guided demo, you play Marisol and one of her clients, Doña Luz. Record COP 100,000 for December 5 on Marisol’s phone. Switch to Doña Luz’s phone and choose **Try a correction**. She remembers paying COP 90,000.

Check Marisol’s December total before you accept the correction. The payment contributes nothing. Doña Luz has confirmed her figure, but Marisol hasn’t seen it yet. Once Marisol agrees, December gains exactly COP 90,000. The original entry stays in the history.

What if Marisol still has the first amount open in another tab? Postgres checks the version and its hash when she confirms. It rejects a reply to the old version, so her click can’t approve a figure she never saw.

Marisol can share a dated summary of confirmed payments with a rental reviewer. The reviewer scans a QR code to open the certificate without an account. Marisol can revoke the link before it expires. For digital payments, Marisol can include the last 4 characters of each transaction reference so the reviewer can ask Marisol to show the matching movement in her app or statement. The certificate shows what two accounts agreed on. It cannot establish that cash changed hands.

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
