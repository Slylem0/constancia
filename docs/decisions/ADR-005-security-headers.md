# ADR-005 — Browser policies for public pages

Status: Accepted

Keep the verifier static so anyone can check a payment record quickly. A fresh nonce
would require request-time rendering and coordination with Next's bootstrap scripts.
Allow inline scripts for hydration and inline styles for Motion and Next rendering.
This reduces protection against injected markup. Only development permits eval.
Block framing and plugins, restrict forms to this site, and deny sensor access.
Screenshot uploads use a file picker.

Set both Amplify URL variables at build time when their origins differ. Rebuild
when origins change. Email and Google sign-in call Amplify. Google authorization
uses top-level navigation. The verifier sends no referrer.

Revalidate documents after releases. Unversioned brand assets and fonts may stay
stale for a week. Next manages hashed bundles. This preserves the branded demo
and verification flow without additional infrastructure or AWS cost.
