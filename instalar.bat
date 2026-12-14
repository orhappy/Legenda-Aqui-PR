@echo off
reg add "HKCU\Software\Adobe\CSXS.11" /v PlayerDebugMode /t REG_SZ /d 1 /f
reg add "HKCU\Software\Adobe\CSXS.12" /v PlayerDebugMode /t REG_SZ /d 1 /f
xcopy "%~dp0*" "%APPDATA%\Adobe\CEP\extensions\LegendasLocais\" /E /I /Y
pause
