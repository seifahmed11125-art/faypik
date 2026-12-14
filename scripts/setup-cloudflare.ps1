# Run locally from PowerShell. Never pass either value as an argument.
$ErrorActionPreference = 'Stop'
Set-PSDebug -Off
$root = Split-Path -Parent $PSScriptRoot
$path = Join-Path $root '.env.local'
git -C $root check-ignore --quiet -- .env.local
if ($LASTEXITCODE -ne 0) { throw 'Refusing a tracked or unignored environment file.' }
if (!(Test-Path -LiteralPath $path)) { New-Item -ItemType File -Path $path | Out-Null }
if ((Get-Item -LiteralPath $path).Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Expected a regular file.' }
$owner = [Security.Principal.WindowsIdentity]::GetCurrent().User
$acl = New-Object Security.AccessControl.FileSecurity
$acl.SetAccessRuleProtection($true,$false)
$acl.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new($owner,'FullControl','Allow'))
$target = Get-Item -LiteralPath $path
if ($PSVersionTable.PSVersion.Major -ge 6) {
  [IO.FileSystemAclExtensions]::SetAccessControl($target,$acl)
} else {
  $target.SetAccessControl($acl)
}
function Read-FilumaValue($label,$pattern) {
  $secret = Read-Host $label -AsSecureString
  try {
    $value = [Net.NetworkCredential]::new('', $secret).Password
    if ($value -cnotmatch $pattern) { throw 'Unexpected format. No values saved.' }
    return $value
  } finally { $secret.Dispose() }
}
$file = [IO.File]::Open($path,'Open','ReadWrite','None')
try {
  $reader = [IO.StreamReader]::new($file,[Text.Encoding]::UTF8,$true,1024,$true)
  $existing = $reader.ReadToEnd()
  $reader.Dispose()
  $lines = @()
  if ($existing -notmatch '(?m)^\s*(?:export\s+)?CLOUDFLARE_ACCOUNT_ID\s*=') {
    $lines += 'CLOUDFLARE_ACCOUNT_ID=' + (Read-FilumaValue 'Cloudflare Account ID' '^[a-fA-F0-9]{32}$')
  }
  if ($existing -notmatch '(?m)^\s*(?:export\s+)?CLOUDFLARE_API_TOKEN\s*=') {
    $lines += 'CLOUDFLARE_API_TOKEN=' + (Read-FilumaValue 'Workers AI API token' '^[A-Za-z0-9_-]{32,256}$')
  }
  if ($lines.Count) {
    $bytes = [Text.Encoding]::UTF8.GetBytes(([Environment]::NewLine + ($lines -join [Environment]::NewLine) + [Environment]::NewLine))
    $file.Write($bytes,0,$bytes.Length)
  }
  Write-Host 'Setup complete. Existing entries preserved. No network request made.'
} finally {
  $file.Dispose()
  Remove-Variable existing,lines,bytes -ErrorAction SilentlyContinue
}
