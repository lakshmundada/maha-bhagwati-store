# Controlled performance report

Generated 2026-12-01T14:26:44+05:30 · branch4 · d5bab017ee773aeb48c9233943062fc22bbd1548

| Measurement | Method | Actual |
|---|---|---|
| Database quote | Twelve warm serialized PGlite calls using performance.now, all in the same synthetic runner | n=12, median 21.36 ms, min 2.51 ms, max 86.37 ms |
| HTTP GET serialized | Read complete loopback order-status bodies, after one warm-up request | n=10, median 41.98 ms, min 23.67 ms, max 75.17 ms |
| HTTP GET limited concurrency | Four loopback order-status GETs issued as one group | n=4, median 222.96 ms, min 219.13 ms, max 224.77 ms |
| Catalogue browser navigation | Chrome loadEventEnd, desktop 1280 × 850, browser cache disabled | n=5, median 4317.50 ms, min 1760.30 ms, max 17661.30 ms |
| Guest status browser navigation | Same Chrome methodology and synthetic loopback server | n=5, median 929.60 ms, min 545.30 ms, max 2140.50 ms |
| Adapter build | PowerShell stopwatch around the complete offline Netlify build command | 704.6707134 seconds |

The measurements use this Windows workstation and a synthetic catalogue where applicable. PGlite timing measures local WASM/query overhead on that workload, not hosted PostgreSQL. A concurrent compiler may affect elapsed times. HTTP figures are loopback time to full response, not a visual page-load SLA. No production performance or capacity conclusion is warranted. Browser screenshots and runner logs record the viewport and browser version when available. No high-volume or hosted load testing was performed.
