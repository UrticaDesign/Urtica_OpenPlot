@echo off
rem Urtica OpenPlot: kopierer programmet til din egen brukermappe og lager et ikon
rem pa skrivebordet og i Start-menyen. Krever ikke administrator.
set "DEST=%LOCALAPPDATA%\Urtica OpenPlot"
if not exist "%DEST%" mkdir "%DEST%"
copy /Y "%~dp0urtica-openplot.html" "%DEST%\" >nul
copy /Y "%~dp0urtica-openplot.ico" "%DEST%\" >nul
powershell -NoProfile -Command "$w=New-Object -ComObject WScript.Shell; $t=Join-Path $env:LOCALAPPDATA 'Urtica OpenPlot\urtica-openplot.html'; $i=Join-Path $env:LOCALAPPDATA 'Urtica OpenPlot\urtica-openplot.ico'; foreach($f in @([Environment]::GetFolderPath('Desktop'),[Environment]::GetFolderPath('Programs'))){ $s=$w.CreateShortcut((Join-Path $f 'Urtica OpenPlot.lnk')); $s.TargetPath=$t; $s.IconLocation=$i; $s.Description='Urtica OpenPlot (uten nett)'; $s.Save() }"
echo.
echo Ferdig: Urtica OpenPlot ligger pa skrivebordet og i Start-menyen.
echo Faerdig: Urtica OpenPlot ligger pa skrivebordet og i Start-menuen.
echo Done: Urtica OpenPlot is on the desktop and in the Start menu.
pause
