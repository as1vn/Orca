# Creates an "Orca" shortcut on your Desktop with the Orca icon.
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$electron = Join-Path $root 'node_modules\electron\dist\electron.exe'
if (-not (Test-Path $electron)) { Write-Host 'Run npm install first.'; exit 1 }
$desk = [Environment]::GetFolderPath('Desktop')
$s = (New-Object -ComObject WScript.Shell).CreateShortcut((Join-Path $desk 'Orca.lnk'))
$s.TargetPath = $electron
$s.Arguments = '"' + $root + '"'
$s.WorkingDirectory = $root
$s.IconLocation = (Join-Path $root 'icon.ico') + ',0'
$s.Description = 'Orca'
$s.Save()
Write-Host 'Done - Orca shortcut created on your Desktop.'
