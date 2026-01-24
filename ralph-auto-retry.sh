#!/bin/bash
# ralph-auto-retry.sh - Simple auto-retry for ralph.sh after rate limits

MAX_ITERATIONS=${1:-10}  # Max iterations per Ralph run
SLEEP_TIME=${2:-2}       # Sleep between Ralph iterations

echo "🚀 Starting Ralph Auto-Retry"
echo "Will automatically restart after rate limits..."
echo ""

while true; do
    echo "[$(date '+%H:%M:%S')] Starting Ralph run..."
    
    ./ralph.sh "$MAX_ITERATIONS" "$SLEEP_TIME"
    exit_code=$?
    
    # If successful completion (exit 0)
    if [ $exit_code -eq 0 ]; then
        echo ""
        echo "✅ All tasks complete!"
        exit 0
    fi
    
    # If error (likely rate limit)
    echo ""
    echo "⏰ Rate limit detected. Waiting 5 hours for reset..."
    echo "Will resume at: $(date -d '+5 hours' '+%H:%M:%S on %Y-%m-%d')"
    echo ""
    
    sleep 18000  # 5 hours = 18000 seconds
    
    echo "Resuming..."
    echo ""
done