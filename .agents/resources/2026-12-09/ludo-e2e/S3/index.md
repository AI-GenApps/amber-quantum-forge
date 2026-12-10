# S3 deep link (BLOCKED)

No screenshots or recording were captured. The iPhone 12 (W3Dev's iPhone 12) was held by another agent-device session (`s0`) the whole time, so no Ludo session could be opened.

Evidence:
- transcript-open-initial.txt: first `open app.w3dev.ludo.debug --session s3` attempt, refused with DEVICE_IN_USE (session s0)
- transcript-record-start.txt: recording start refused, needs an active app session
- transcript-cli-room-A1.txt: CLI room created by admin CLI player S3A (room CMI5SA, 2 seats, waiting), used for the deeplink test

Lock state at 10:11 and 10:18 IST: runner xcodebuild PID 51930 under agent-device daemon PID 4924, runner log showing AGENT_DEVICE_RUNNER_IDLE_KEEPALIVE. Simlock lists the device as ready with no lease.
