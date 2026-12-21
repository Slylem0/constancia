# Production availability on December 20, 2026

The public demo worked at 21:20 UTC. **All 11 scheduled keep-alive runs failed.** These observations cannot establish continuous uptime through judging.

## Signed-out production check

At 21:19:45 UTC on December 20, curl fetched [the home page](https://constancia.amplify.app/) in 609 ms and [the verifier](https://constancia.amplify.app/v) in 629 ms. Both returned HTTP 200. Each time is a single request's total elapsed time. These responses establish that the HTML loaded. The verifier fetches certificate data separately.

At 21:20:15 UTC, a fresh headless Chromium 159 session opened the [README demo certificate](https://constancia.amplify.app/v#t=007qWIreR-yJStdoSeWe2lkOngqXaEzUocBRqaHUQBQ) using the full link with its token fragment. The backend returned HTTP 200 for `/rest/rpc/verify_certificate`. The page identified synthetic data, matched code `EC65-817A-A44D-3FC3` and showed two clients, zero declared-only payments and one excluded dispute.

| Month | Confirmed payments | Confirmed amount |
| --- | ---: | ---: |
| October 2026 | 1 | COP 100,000 |
| November 2026 | 2 | COP 215,000 |
| December 2026 | 2 | COP 205,000 |
| **Sum of displayed rows** | **5** | **COP 520,000** |

## Daily keep-alive history

The [public GitHub API](https://api.github.com/repos/Slylem0/constancia/actions/workflows/keep-alive.yml/runs?per_page=14) returned 11 runs. Every UTC date from December 11 through 20 has a run, with two on December 16. The longest interval between starts was 30 h 17 min 50 s. Duration uses GitHub's last update time minus run start, rounded to whole seconds.

| Started (UTC) | Conclusion | Duration | GitHub Actions |
| --- | --- | ---: | --- |
| 2026-12-20 17:19:22 | failure | 16 s | [50655830680](https://github.com/Slylem0/constancia/actions/runs/50655830680) |
| 2026-12-19 17:01:32 | failure | 15 s | [50514561404](https://github.com/Slylem0/constancia/actions/runs/50514561404) |
| 2026-12-18 17:42:17 | failure | 18 s | [50352294749](https://github.com/Slylem0/constancia/actions/runs/50352294749) |
| 2026-12-17 17:54:58 | failure | 10 s | [50119532372](https://github.com/Slylem0/constancia/actions/runs/50119532372) |
| 2026-12-16 21:01:46 | failure | 10 s | [49903924401](https://github.com/Slylem0/constancia/actions/runs/49903924401) |
| 2026-12-16 05:55:41 | failure | 14 s | [49730420264](https://github.com/Slylem0/constancia/actions/runs/49730420264) |
| 2026-12-15 10:04:09 | failure | 11 s | [49514463864](https://github.com/Slylem0/constancia/actions/runs/49514463864) |
| 2026-12-14 03:46:19 | failure | 12 s | [49207625140](https://github.com/Slylem0/constancia/actions/runs/49207625140) |
| 2026-12-13 04:23:23 | failure | 13 s | [49066350258](https://github.com/Slylem0/constancia/actions/runs/49066350258) |
| 2026-12-12 05:51:53 | failure | 13 s | [48938480578](https://github.com/Slylem0/constancia/actions/runs/48938480578) |
| 2026-12-11 05:51:18 | failure | 13 s | [48723794261](https://github.com/Slylem0/constancia/actions/runs/48723794261) |

In every [workflow](../../../.github/workflows/keep-alive.yml) run, GitHub reported failure at “Call anonymous heartbeat” and skipped “Finish pending account deletions”. The step checks configuration before calling the backend. Its conclusion alone cannot establish whether the request reached the backend or why it failed.

**Basic plan inactivity pause and recovery remain untested.** Whether anonymous heartbeats reset the seven-day timer is also unverified. See [architecture §7.2](../../architecture.md) and the [earlier production measurements](2026-12-10-gen3.md).

## Cause and fix (December 20, 2026)

The run log shows `curl: (22) ... 404` with PostgREST error `PGRST125 "Invalid path specified in request URL"`: the workflow called `/rest/v1/rpc/heartbeat`, while the Amplify Gen 3 backend serves RPCs at `/rest/rpc/<name>` (the live verifier calls `/rest/rpc/verify_certificate`). Commit `fix(ops): keep-alive calls /rest/rpc/heartbeat` corrects the path. The fix takes effect on the first scheduled run after it reaches `main` on GitHub; The fix reached `main` on December 20, 2026. A manual run at 00:10 UTC on December 21 ([50699045443](https://github.com/Slylem0/constancia/actions/runs/50699045443)) succeeded, including the heartbeat and pending-deletion steps. The scheduled runs still need to be recorded over the following days.

## If the demo stops rendering

Follow the [demo runbook](../demo.md) to check the fixture, renew an inactive certificate and verify the published link signed out.
