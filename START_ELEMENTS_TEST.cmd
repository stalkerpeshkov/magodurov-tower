@echo off
cd /d "%~dp0"
set "VITE_ELEMENT_TEST_BUILD=1"
set "VITE_TELEMETRY_URL="
echo Tower Elements test: http://127.0.0.1:5181/
call npm run dev -- --port 5181 --strictPort