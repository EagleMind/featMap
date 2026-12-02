# Installs (or updates) the feature-map skill into your personal Claude Code skills folder.
$src = Join-Path $PSScriptRoot "feature-map"
$dst = Join-Path $HOME ".claude\skills\feature-map"
if (Test-Path $dst) { Remove-Item -Recurse -Force $dst }
Copy-Item -Recurse $src $dst
Write-Host "Installed feature-map skill to $dst"
