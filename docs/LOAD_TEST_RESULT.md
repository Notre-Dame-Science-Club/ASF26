# Load test result

Run on 2026-12-13, local MongoDB (not Atlas), Node v22.23.5, MongoDB 8.3.7.

| Scenario | Requests | OK | Other answers | p50 ms | p95 ms | max ms | Wall s | DB ops (insert+query+update+delete+getmore) | ops per request | peak ops/s |
|---|---|---|---|---|---|---|---|---|---|---|
| 100 concurrent manual payment submissions | 100 | 100 | none | 622 | 654 | 656 | 0.66 | 800 | 8.0 | 1745 |
| 50 concurrent Full Pass orders, cap 30 (mixed manual and gateway) | 50 | 30 | SOLD_OUT: 20 | 853 | 1343 | 1715 | 1.72 | 771 | 15.4 | 1315 |
| 100 concurrent event registrations, 60 seats | 100 | 60 | EVENT_FULL: 40 | 1739 | 2554 | 2947 | 2.95 | 2147 | 21.5 | 1640 |
| 100 concurrent CR application submits | 100 | 100 | none | 461 | 481 | 485 | 0.49 | 537 | 5.4 | 1275 |
| 300 concurrent public reads (segments, settings, portals, schedule, committee, about) | 300 | 300 | none | 676 | 1081 | 1118 | 1.16 | 550 | 1.8 | 2015 |

Cap check: Full Pass seats taken after scenario 2 = 30 (cap 30). Event seats taken after scenario 3 = 60 (cap 60). CR applications stored after scenario 4 = 100 (one per person).

How to read: the Atlas free cluster allows about 100 operations per second. 'peak ops/s' is the busiest fifth of a second here, multiplied up; a burst above 100 is slowed down by Atlas, not failed, but it adds seconds. 'ops per request' is what matters for planning: at 100 ops/s a registration burst of N people costs about N x ops-per-request / 100 seconds.
