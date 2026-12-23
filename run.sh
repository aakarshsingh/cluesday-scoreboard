#!/bin/sh
# Railway never restarts a scheduled service, so restart the app here if it crashes.
# A planned stop (AutoShutdownService) exits 0, which ends the run.
MAX_RESTARTS=10

# Pass Railway's stop signal on, so a redeploy still shuts the app down cleanly
stop() {
	kill -TERM "$pid" 2>/dev/null
	wait "$pid"
	exit 0
}
trap stop TERM INT

restarts=0
while :; do
	java -jar app.jar &
	pid=$!
	wait "$pid"
	code=$?
	if [ "$code" -eq 0 ]; then
		exit 0
	fi
	restarts=$((restarts + 1))
	if [ "$restarts" -gt "$MAX_RESTARTS" ]; then
		echo "App exited with code $code, giving up after $MAX_RESTARTS restarts"
		exit "$code"
	fi
	echo "App exited with code $code, restarting ($restarts/$MAX_RESTARTS)"
	sleep 5
done
