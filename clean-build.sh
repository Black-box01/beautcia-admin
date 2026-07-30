#!/bin/bash
# Clean stale build artifacts before vercel build
cd "$(dirname "$0")"
rm -rf .next .vercel/output
echo "cleaned: .next and .vercel/output removed"
